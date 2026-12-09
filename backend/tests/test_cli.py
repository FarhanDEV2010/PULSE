"""CLI transport tests, including an actual loopback redirect boundary."""
import importlib.util
import json
import threading
import urllib.error
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from unittest.mock import Mock

import pytest

spec = importlib.util.spec_from_file_location("pulse_cli_under_test", Path(__file__).resolve().parents[2] / "cli" / "pulse_cli.py")
cli = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cli)


def transport(monkeypatch, payload: bytes):
    response = Mock()
    response.__enter__ = Mock(return_value=response)
    response.__exit__ = Mock(return_value=False)
    response.read.return_value = payload
    opener = Mock()
    opener.open.return_value = response
    monkeypatch.setattr(cli.urllib.request, "build_opener", Mock(return_value=opener))
    return opener


def test_cli_workspace_token(monkeypatch, capsys):
    monkeypatch.setenv("PULSE_ADMIN_TOKEN", "  cli-fixture-token  ")
    monkeypatch.setenv("PULSE_API_URL", "http://127.0.0.1:8080/api/v1/")
    opener = transport(monkeypatch, b'{"providers_count": 0}')
    assert cli.main(["overview"]) == 0
    request = opener.open.call_args.args[0]
    assert request.full_url == "http://127.0.0.1:8080/api/v1/overview"
    assert request.get_header("X-pulse-admin-token") == "cli-fixture-token"
    output = capsys.readouterr()
    assert json.loads(output.out)["providers_count"] == 0
    assert "cli-fixture-token" not in output.out + output.err


def test_cli_csv_is_not_json_decoded(monkeypatch, capsys):
    text = 'id,response\r\n1,"hello, world"\r\n'
    opener = transport(monkeypatch, text.encode("utf-8-sig"))
    assert cli.main(["models", "--export", "7", "--format", "csv"]) == 0
    assert capsys.readouterr().out == text
    assert opener.open.call_args.args[0].full_url.endswith("/models/7/export?format=csv")


def test_cli_json_and_custom_token_variable(monkeypatch, capsys):
    monkeypatch.setenv("TEST_WORKSPACE_TOKEN", "alternative-fixture-token")
    opener = transport(monkeypatch, b'[{"id": 7}]')
    assert cli.main(["--token-env", "TEST_WORKSPACE_TOKEN", "models", "--export", "7"]) == 0
    assert json.loads(capsys.readouterr().out) == [{"id": 7}]
    assert opener.open.call_args.args[0].get_header("X-pulse-admin-token") == "alternative-fixture-token"


def test_cli_unauthenticated_error_does_not_echo_body(monkeypatch, capsys):
    opener = transport(monkeypatch, b'{}')
    opener.open.side_effect = urllib.error.HTTPError("http://test.invalid", 401, "Unauthorized", {}, BytesIO(b"private-body"))
    assert cli.main(["overview"]) == 1
    output = capsys.readouterr()
    assert "PULSE_ADMIN_TOKEN" in output.err
    assert "private-body" not in output.out + output.err


@pytest.mark.parametrize("url", ["file:///tmp/private", "http://user:password@test.invalid", "http://test.invalid?token=secret"])
def test_cli_rejects_unsafe_api_urls(url):
    with pytest.raises(ValueError, match="API URL must be"):
        cli.api("/health", base_url=url)


def test_cli_dataset_import(monkeypatch, tmp_path, capsys):
    path = tmp_path / "cases.yaml"
    path.write_text('- name: Sample\n  category: test\n  prompt: Hello\n', encoding="utf-8")
    opener = transport(monkeypatch, b'{"id": 1}')
    assert cli.main(["dataset", str(path), "--name", "Fixture"]) == 0
    request = opener.open.call_args.args[0]
    assert request.method == "POST"
    assert json.loads(request.data)["cases"][0]["prompt"] == "Hello"
    assert json.loads(capsys.readouterr().out)["id"] == 1


@contextmanager
def local_server(handler):
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)


def test_cli_never_forwards_token_on_redirect(monkeypatch):
    destination_requests = []

    class Destination(BaseHTTPRequestHandler):
        def do_GET(self):
            destination_requests.append(self.headers.get("X-Pulse-Admin-Token"))
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"{}")

        def log_message(self, *_):
            pass

    with local_server(Destination) as destination:
        class Redirect(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(302)
                self.send_header("Location", destination + "/capture")
                self.end_headers()

            def log_message(self, *_):
                pass

        with local_server(Redirect) as source:
            monkeypatch.setenv("PULSE_ADMIN_TOKEN", "not-for-redirect-destination")
            with pytest.raises(RuntimeError, match="redirect refused"):
                cli.api("/overview", base_url=source)
    assert destination_requests == []
