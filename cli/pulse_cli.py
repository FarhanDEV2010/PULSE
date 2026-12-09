# PULSE Python CLI — health, evidence export, and dataset loading.
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from functools import partial

DEFAULT_API = "http://localhost:8000/api/v1"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """Never forward the workspace token to a redirect destination."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def api(path: str, method: str = "GET", data: dict | None = None, *,
        base_url: str | None = None, token_env: str = "PULSE_ADMIN_TOKEN", as_text: bool = False):
    base_url = (base_url or os.environ.get("PULSE_API_URL", DEFAULT_API)).rstrip("/")
    parsed = urllib.parse.urlsplit(base_url)
    if (parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username is not None
            or parsed.password is not None or parsed.query or parsed.fragment):
        raise ValueError("API URL must be HTTP(S), without credentials, query, or fragment")
    body = json.dumps(data, ensure_ascii=False).encode("utf-8") if data is not None else None
    headers = {"Content-Type": "application/json", "Accept": "text/csv" if as_text else "application/json"}
    token = os.environ.get(token_env, "").strip()
    if token:
        headers["X-Pulse-Admin-Token"] = token
    req = urllib.request.Request(base_url + path, data=body, method=method, headers=headers)
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=60) as response:
            text = response.read().decode("utf-8-sig")
            return text if as_text else json.loads(text)
    except urllib.error.HTTPError as exc:
        if 300 <= exc.code < 400:
            raise RuntimeError("API redirect refused; set --api to the final trusted API URL") from exc
        if exc.code == 401:
            raise RuntimeError(f"Workspace access required; set the {token_env} environment variable") from exc
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"API returned HTTP {exc.code}: {detail}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Cannot connect to PULSE at {base_url}: {exc.reason}") from exc


def load_cases(path: str) -> list[dict]:
    from pathlib import Path

    import yaml
    data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, list) or not data:
        raise ValueError("Dataset YAML must be a non-empty list of benchmark cases")
    return data


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="pulse", description="Operate PULSE model intelligence evidence via its REST API")
    parser.add_argument("--api", default=os.environ.get("PULSE_API_URL", DEFAULT_API), help="API base URL (or PULSE_API_URL)")
    parser.add_argument("--token-env", default="PULSE_ADMIN_TOKEN", help="Environment variable holding the workspace token (default: %(default)s); never pass the token itself")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("health", help="Check API availability")
    sub.add_parser("overview", help="Print measured workspace statistics as JSON")
    exp = sub.add_parser("experiments", help="List experiment history")
    exp.add_argument("--limit", type=int, default=20)
    details = sub.add_parser("experiment", help="Inspect one experiment and its persisted runs")
    details.add_argument("id")
    models = sub.add_parser("models", help="List configured models")
    models.add_argument("--export", type=int, metavar="MODEL_ID", help="Export a model's results")
    models.add_argument("--format", choices=("csv", "json"), default="json")
    data = sub.add_parser("dataset", help="Import a UTF-8 benchmark dataset from YAML")
    data.add_argument("path")
    data.add_argument("--name", required=True)
    data.add_argument("--description", default="User-imported benchmark dataset")
    data.add_argument("--public", action="store_true", help="Mark the suite public (publishing workflow not yet enabled)")
    args = parser.parse_args(argv)
    call = partial(api, base_url=args.api, token_env=args.token_env)
    try:
        if args.command == "health":
            print(json.dumps(call("/health"), ensure_ascii=False, indent=2))
        elif args.command == "overview":
            print(json.dumps(call("/overview"), ensure_ascii=False, indent=2))
        elif args.command == "experiments":
            print(json.dumps(call(f"/experiments?limit={max(1,min(200,args.limit))}"), ensure_ascii=False, indent=2))
        elif args.command == "experiment":
            print(json.dumps(call(f"/experiments/{urllib.parse.quote(args.id, safe='')}"), ensure_ascii=False, indent=2))
        elif args.command == "models":
            if args.export:
                payload = call(f"/models/{args.export}/export?format={args.format}", as_text=args.format == "csv")
                if args.format == "csv":
                    # The endpoint already returns CSV, including headers for an empty export.
                    sys.stdout.write(payload)
                else:
                    print(json.dumps(payload, ensure_ascii=False, indent=2))
            else:
                print(json.dumps(call("/models"), ensure_ascii=False, indent=2))
        elif args.command == "dataset":
            suite = call("/benchmarks", "POST", {"name":args.name,"description":args.description,
                "is_public":args.public,"cases":load_cases(args.path)})
            print(json.dumps(suite, ensure_ascii=False, indent=2))
            if args.public:
                print("Note: setting public visibility does not publish or sanitize confidential data. Publishing APIs are not implemented.",file=sys.stderr)
        return 0
    except (RuntimeError, ValueError, OSError, ImportError) as exc:
        print(f"pulse: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
