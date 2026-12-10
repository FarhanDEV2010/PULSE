"""Route-surface gaps: isolated SQLite fixtures and mocked provider transport only."""
import csv
import io

import httpx
import pytest
from sqlalchemy import select

from app.core.config import settings
from app.database.models import Experiment
from test_api import launch


def test_core_catalog_lists_and_single_suite_are_exact(client, configured):
    assert client.get('/api/v1/providers').json() == [configured['provider']]
    assert client.get('/api/v1/models').json() == configured['models']
    assert client.get('/api/v1/benchmarks').json() == [configured['suite']]
    suite = client.get(f"/api/v1/benchmarks/{configured['suite']['id']}")
    assert suite.status_code == 200 and suite.json() == configured['suite']
    assert suite.json()['cases'][0]['prompt'] == 'فقط بنویس: شیراز'


def test_catalog_test_and_refresh_never_generate_or_register_models(client, configured, monkeypatch):
    requests = []
    def handler(request):
        requests.append((request.method, request.url.path))
        assert request.method == 'GET' and request.url.path == '/custom/v7/models'
        return httpx.Response(200, json={'data': [{'id': 'fixture-a'}, {'id': 'fixture-b'}]})
    original = httpx.AsyncClient
    def factory(*args, **kwargs):
        kwargs['transport'] = httpx.MockTransport(handler)
        return original(*args, **kwargs)
    monkeypatch.setattr(httpx, 'AsyncClient', factory)
    prefix = f"/api/v1/providers/{configured['provider']['id']}"
    response = client.post(prefix + '/test')
    assert response.status_code == 200 and response.json()['ok'] is True
    assert response.json()['models'] == ['fixture-a', 'fixture-b']
    refreshed = client.post(prefix + '/models/refresh')
    assert refreshed.status_code == 200 and refreshed.json() == {'models': ['fixture-a', 'fixture-b']}
    assert len(requests) == 2
    assert client.get('/api/v1/models').json() == configured['models']
    assert client.get('/api/v1/experiments').json() == []


@pytest.mark.parametrize('path,method', [
    ('/providers/999/test', 'post'), ('/providers/999/models/refresh', 'post'),
    ('/models/999/dna', 'get'), ('/models/999/export?format=json', 'get'),
    ('/benchmarks/999', 'get'), ('/experiments/missing', 'get'),
    ('/experiments/missing/cancel', 'post'), ('/experiments/missing/report.pdf', 'get'),
    ('/runs/999/autopsy', 'get'), ('/experiments/missing/adaptive-suggestions', 'get'),
    ('/arena/sessions/missing', 'get'), ('/arena/experiments/missing/sessions', 'get'),
    ('/arena/experiments/missing/statistics', 'get'),
])
def test_missing_resources_do_not_fabricate_records(client, path, method):
    response = getattr(client, method)('/api/v1' + path)
    assert response.status_code == 404
    assert client.get('/api/v1/overview').json()['runs_count'] == 0


def test_cancel_accepts_only_active_states_without_provider_requests(client, configured, db_factory):
    with db_factory() as db:
        rows = [Experiment(suite_id=configured['suite']['id'], status=status,
                           model_ids=[configured['models'][0]['id']], execution_parameters={})
                for status in ['queued', 'running']]
        db.add_all(rows); db.commit()
        ids = [row.id for row in rows]
    for identifier in ids:
        response = client.post(f'/api/v1/experiments/{identifier}/cancel')
        assert response.status_code == 200 and response.json()['status'] == 'cancelling'
        assert client.post(f'/api/v1/experiments/{identifier}/cancel').status_code == 409
    assert client.get('/api/v1/overview').json()['runs_count'] == 0


def test_exports_preserve_stored_unicode_snapshots_and_empty_headers(client, configured, mock_generation):
    model_id = configured['models'][0]['id']
    assert client.get(f'/api/v1/models/{model_id}/export?format=json').json() == []
    empty = client.get(f'/api/v1/models/{model_id}/export?format=csv')
    assert empty.status_code == 200 and 'prompt_variant' in empty.text
    exp = launch(client, configured, repetitions=1)
    exported = client.get(f'/api/v1/models/{model_id}/export?format=json')
    expected = [row for row in exp['runs'] if row['model_id'] == model_id]
    assert exported.status_code == 200 and exported.json() == expected
    response = client.get(f'/api/v1/models/{model_id}/export?format=csv')
    rows = list(csv.DictReader(io.StringIO(response.text)))
    assert len(rows) == 1 and rows[0]['response'] == 'شیراز'
    assert response.headers['content-type'].startswith('text/csv')
    assert 'attachment;' in response.headers['content-disposition']
    assert client.get(f'/api/v1/models/{model_id}/export?format=html').status_code == 422


def test_adaptive_suggestions_are_evidence_only_and_never_launch_follow_up(client, configured, monkeypatch, db_factory):
    from app.database.models import ExperimentRun
    from app.providers.base import ProviderAdapter, ProviderError

    requests = []
    async def timed_out(self, prompt, parameters=None):
        requests.append(prompt)
        raise ProviderError('Provider request timed out', category='timeout')
    monkeypatch.setattr(ProviderAdapter, 'generate', timed_out)
    assert client.get('/api/v1/arena/experiments').json() == []
    failed = launch(client, configured, repetitions=1)
    generation_count = len(requests)
    with db_factory() as db:
        before = {table: len(db.scalars(select(table)).all()) for table in (Experiment, ExperimentRun)}
    response = client.get(f"/api/v1/experiments/{failed['id']}/adaptive-suggestions")
    assert response.status_code == 200
    assert response.json()['suggestions'] == [{
        'trigger': 'timeout', 'observed_count': 2, 'suggested_category': 'reliability',
        'rationale': 'Repeat with the same conditions and a bounded timeout to separate transient provider failure from a repeatable latency issue.',
        'status': 'recommendation_only',
    }]
    assert len(requests) == generation_count == 2
    with db_factory() as db:
        assert {table: len(db.scalars(select(table)).all()) for table in before} == before

    async def succeeded(self, prompt, parameters=None):
        return {'text': 'شیراز', 'input_tokens': None, 'output_tokens': None, 'provider_metadata': {}}
    monkeypatch.setattr(ProviderAdapter, 'generate', succeeded)
    successful = launch(client, configured, repetitions=1)
    assert client.get(f"/api/v1/experiments/{successful['id']}/adaptive-suggestions").json()['suggestions'] == []


def test_queue_failure_is_persisted_without_model_requests(client, configured, monkeypatch, db_factory):
    from app.services import jobs
    def unavailable(_identifier):
        raise RuntimeError('queue unavailable fixture')
    monkeypatch.setattr(settings, 'job_backend', 'redis')
    monkeypatch.setattr(jobs, 'enqueue', unavailable)
    response = client.post('/api/v1/experiments', json={
        'suite_id': configured['suite']['id'], 'model_ids': [configured['models'][0]['id']],
    })
    assert response.status_code == 503
    with db_factory() as db:
        row = db.scalar(select(Experiment))
        assert row.status == 'failed' and row.completed_at is not None
        assert row.error == 'Job queue unavailable; no provider requests were sent'
        assert row.runs == []
