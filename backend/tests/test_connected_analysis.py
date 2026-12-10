"""Analysis clients use stored fixtures only; provider HTTP is forbidden by conftest."""
import pytest
from sqlalchemy import delete, select

from app.core.config import settings
from app.database.models import ArenaSession, BenchmarkCase, ExperimentRun, ModelConfig
from app.intelligence.observable import diff
from test_api import launch


def compare(client, exp, models=None):
    response = client.post('/api/v1/comparisons', json={
        'experiment_id': exp['id'], 'model_ids': models or exp['model_ids']})
    assert response.status_code == 200, response.text
    return response.json()


def optimize(client, exp, **extra):
    return client.post(f"/api/v1/optimizer?experiment_id={exp['id']}", json={
        'category': 'persian_comprehension', 'priorities': {'quality': 1}, **extra})


def test_comparison_preserves_selected_sides_variants_errors_and_snapshots(client, configured, mock_generation, db_factory):
    case_id = configured['suite']['cases'][0]['id']
    exp = launch(client, configured, prompt_variations={case_id: ['Variant prompt']})
    assert {run['prompt_variant'] for run in exp['runs']} == {'original', 'variation_1'}
    ids = list(reversed(exp['model_ids']))
    with db_factory() as db:
        case = db.get(BenchmarkCase, case_id)
        case.prompt, case.name, case.category, case.expected_answer = 'Edited prompt', 'Edited name', 'edited', 'Edited reference'
        model = db.get(ModelConfig, ids[0])
        model.name, model.model_identifier = 'Edited model', 'edited-model'
        row = db.get(ExperimentRun, exp['runs'][0]['id'])
        row.status, row.error, row.response, row.score = 'error', 'Provider returned HTTP 400', None, None
        db.commit()
    result = compare(client, exp, ids)
    assert len(result['comparisons']) == 4
    assert all(pair['model_a_id'] == ids[0] and pair['model_b_id'] == ids[1] for pair in result['comparisons'])
    assert all(pair['case_name'] == 'Persian fact' for pair in result['comparisons'])
    assert {pair['prompt'] for pair in result['comparisons']} == {'فقط بنویس: شیراز', 'Variant prompt'}
    error_pair = next(pair for pair in result['comparisons'] if pair['run_b_id'] == exp['runs'][0]['id'])
    assert error_pair['diff'] is None and error_pair['error_b'] == 'Provider returned HTTP 400'
    detail = client.get(f"/api/v1/experiments/{exp['id']}").json()
    assert all(row['case_name'] == 'Persian fact' and row['category'] == 'persian_comprehension' for row in detail['runs'])
    assert all(row['model_name'] != 'Edited model' for row in detail['runs'])
    variant = next(row for row in exp['runs'] if row['prompt_variant'] == 'variation_1')
    autopsy = client.get(f"/api/v1/runs/{variant['id']}/autopsy").json()
    assert autopsy['test_case']['prompt'] == 'Variant prompt'
    assert autopsy['test_case']['expected_behavior'] == 'شیراز'


@pytest.mark.parametrize(('a', 'b', 'expected'), [
    ('{"a":1,"b":[true]}', '{"b":[true],"a":1.0}', True),
    ('true', '1', False), ('{"v":[false]}', '{"v":[0]}', False),
    ('{"v":1}', '{"v":"1"}', False), ('NaN', 'NaN', None),
    ('Infinity', 'Infinity', None), ('not JSON', '{}', None),
])
def test_json_diff_is_type_aware_and_strict(a, b, expected):
    assert diff(a, b)['canonical_json_equal'] is expected


def test_server_selected_arena_is_matched_anonymous_resumable_and_one_vote(client, configured, mock_generation, db_factory):
    case_id = configured['suite']['cases'][0]['id']
    exp = launch(client, configured, prompt_variations={case_id: ['Variant prompt']})
    listing = client.get('/api/v1/arena/experiments')
    assert listing.status_code == 200
    assert listing.json()[0]['id'] == exp['id']
    assert all(set(row) == {'id', 'status', 'created_at', 'suite_name', 'case_count'} for row in listing.json())
    created = client.post('/api/v1/arena/sessions/start', json={'experiment_id': exp['id']})
    assert created.status_code == 200, created.text
    session = created.json()
    for field in ('model_name', 'model_identifier', 'run_id', 'reveal', 'presentation_order'):
        assert field not in created.text
    with db_factory() as db:
        stored = db.get(ArenaSession, session['id'])
        a, b = db.get(ExperimentRun, stored.run_a_id), db.get(ExperimentRun, stored.run_b_id)
        assert (a.case_id, a.prompt_variant, a.repetition) == (b.case_id, b.prompt_variant, b.repetition)
        assert a.model_id != b.model_id and a.status == b.status == 'success'
    saved = client.get(f"/api/v1/arena/experiments/{exp['id']}/sessions").json()
    assert saved == [{'id': session['id'], 'voted': False, 'choice': None, 'created_at': saved[0]['created_at']}]
    assert client.get(f"/api/v1/arena/sessions/{session['id']}").json() == session
    voted = client.post(f"/api/v1/arena/sessions/{session['id']}/vote", json={'choice': 'skip', 'confidence': 3})
    assert voted.status_code == 200 and voted.json()['voted'] and 'reveal' in voted.json()
    assert client.post(f"/api/v1/arena/sessions/{session['id']}/vote", json={'choice': 'a', 'confidence': 5}).status_code == 409
    reloaded = client.get(f"/api/v1/arena/sessions/{session['id']}").json()
    assert reloaded['choice'] == 'skip' and reloaded['confidence'] == 3
    stats = client.get(f"/api/v1/arena/experiments/{exp['id']}/statistics").json()
    assert stats['votes'] == {'a': 0, 'b': 0, 'tie': 0, 'skip': 1}
    assert stats['pairwise_run_preferences'] == []
    assert client.get(f"/api/v1/arena/experiments/{exp['id']}/sessions").json()[0]['voted']


def test_arena_rejects_mismatched_repetitions_variants_errors_and_empty_output(client, configured, mock_generation, db_factory):
    exp = launch(client, configured)
    def start(a, b):
        return client.post('/api/v1/arena/sessions', json={'experiment_id': exp['id'], 'run_id_a': a['id'], 'run_id_b': b['id']})
    a = next(r for r in exp['runs'] if r['model_id'] == exp['model_ids'][0] and r['repetition'] == 1)
    b = next(r for r in exp['runs'] if r['model_id'] == exp['model_ids'][1] and r['repetition'] == 2)
    assert start(a, b).status_code == 422
    with db_factory() as db:
        for row in db.scalars(select(ExperimentRun)).all():
            row.response, row.status = '', 'error'
        db.commit()
    assert client.post('/api/v1/arena/sessions/start', json={'experiment_id': exp['id']}).status_code == 422
    assert client.get(f"/api/v1/arena/experiments/{exp['id']}/sessions").json() == []
    assert client.get('/api/v1/arena/sessions/missing').status_code == 404
    assert client.post('/api/v1/arena/sessions/start', json={'experiment_id': '0'*36}).status_code == 404


def test_arena_snapshot_reference_and_admin_guards(client, configured, mock_generation, db_factory, monkeypatch):
    exp = launch(client, configured, repetitions=1)
    with db_factory() as db:
        case = db.get(BenchmarkCase, configured['suite']['cases'][0]['id'])
        case.expected_answer, case.prompt = 'Edited reference', 'Edited prompt'
        db.commit()
    monkeypatch.setattr(settings, 'admin_token', 'unit-workspace-token')
    payload = {'experiment_id': exp['id']}
    assert client.post('/api/v1/arena/sessions/start', json=payload).status_code == 401
    auth = {'X-Pulse-Admin-Token': 'unit-workspace-token'}
    created = client.post('/api/v1/arena/sessions/start', json=payload, headers=auth).json()
    assert created['case']['expected_answer'] == 'شیراز'
    assert created['case']['prompt'] == 'فقط بنویس: شیراز'
    assert client.post(f"/api/v1/arena/sessions/{created['id']}/vote", json={'choice': 'a', 'confidence': 3}).status_code == 401
    assert client.post(f"/api/v1/arena/sessions/{created['id']}/vote", json={'choice': 'a', 'confidence': 0}, headers=auth).status_code == 422


@pytest.mark.parametrize('priorities', [{}, {'quality': 0}, {'quality': -1}, {'unknown': 1}, {'quality': 'Infinity'}, {'quality': 'NaN'}])
def test_optimizer_rejects_meaningless_weights(client, configured, mock_generation, priorities):
    exp = launch(client, configured, repetitions=1)
    assert optimize(client, exp, priorities=priorities).status_code == 422


@pytest.mark.parametrize('missing', ['model', 'repetition'])
def test_optimizer_does_not_rank_an_incomplete_expected_matrix(client, configured, mock_generation, db_factory, missing):
    exp = launch(client, configured)
    with db_factory() as db:
        condition = (ExperimentRun.model_id == exp['model_ids'][1]) if missing == 'model' else (ExperimentRun.repetition == 2)
        db.execute(delete(ExperimentRun).where(ExperimentRun.experiment_id == exp['id'], condition))
        db.commit()
    response = optimize(client, exp)
    assert response.status_code == 200
    assert response.json()['recommendations'] == []
    assert response.json()['notice'].startswith('Incomplete matched run matrix')


def test_optimizer_unknown_stream_cost_is_excluded_not_zero(client, configured, monkeypatch):
    from app.providers.base import ProviderAdapter
    async def stream(self, prompt, parameters=None):
        yield 'شیراز'
    monkeypatch.setattr(ProviderAdapter, 'generate_stream', stream)
    exp = launch(client, configured, stream=True, repetitions=1)
    result = optimize(client, exp, priorities={'cost': 1}).json()
    assert result['recommendations'] == [] and len(result['excluded']) == 2
    assert all(row['mean_cost_per_run'] is None for row in result['excluded'])
    assert all(row['reason'] == 'Cost priority requires known pricing and token usage' for row in result['excluded'])


def test_regressions_require_complete_matching_windows_and_respect_sample_minimum(client, configured, mock_generation, db_factory):
    a, b = launch(client, configured, repetitions=3), launch(client, configured, repetitions=3)
    with db_factory() as db:
        for row in db.scalars(select(ExperimentRun).where(ExperimentRun.experiment_id == b['id'])).all():
            row.score = 0
        db.commit()
    q = client.get('/api/v1/regressions?minimum_samples=3').json()
    assert len(q['comparisons']) == len(q['alerts']) == 2
    assert all(any(c['metric'] == 'quality' for c in row['changes']) for row in q['alerts'])
    assert client.get('/api/v1/regressions?minimum_samples=4').json()['comparisons'] == []
    with db_factory() as db:
        db.execute(delete(ExperimentRun).where(ExperimentRun.repetition == 3))
        db.commit()
    assert client.get('/api/v1/regressions?minimum_samples=2').json()['comparisons'] == []
    assert client.get('/api/v1/regressions?minimum_samples=1').status_code == 422
