"""Create local/Compose secrets without printing them or overwriting existing files."""
import argparse
import os
import secrets
from pathlib import Path

from cryptography.fernet import Fernet

ROOT = Path(__file__).resolve().parents[1]


def encryption_key(key_file: Path | None = None) -> str:
    if key_file is not None:
        key = key_file.read_text(encoding="ascii").strip()
    else:
        candidates = [ROOT / "backend/data/.secret_key", ROOT / "data/.secret_key"]
        found = {path.read_text(encoding="ascii").strip() for path in candidates if path.is_file()}
        if os.environ.get("PULSE_ENCRYPTION_KEY"):
            found.add(os.environ["PULSE_ENCRYPTION_KEY"].strip())
        if len(found) > 1:
            raise ValueError("Multiple existing encryption keys found; explicitly choose --encryption-key-file")
        key = next(iter(found)) if found else Fernet.generate_key().decode()
    Fernet(key.encode("ascii"))  # Validate before creating any .env; never print the key.
    return key


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / ".env")
    parser.add_argument("--encryption-key-file", type=Path, help="Reuse an existing Fernet key without printing it; default reuses a key in backend/data or data if present")
    args = parser.parse_args()
    if args.output.exists():
        parser.error(f"{args.output} already exists; refusing to overwrite secrets")
    try:
        key = encryption_key(args.encryption_key_file)
    except (ValueError, OSError, UnicodeError):
        parser.error("Cannot safely read a valid encryption key; preserve existing keys and review --encryption-key-file")
    template = (ROOT / ".env.example").read_text(encoding="utf-8")
    content = template.replace("PULSE_ENCRYPTION_KEY=\n", f"PULSE_ENCRYPTION_KEY={key}\n")
    content = content.replace("PULSE_ADMIN_TOKEN=\n", f"PULSE_ADMIN_TOKEN={secrets.token_hex(32)}\n")
    content = content.replace("POSTGRES_PASSWORD=\n", f"POSTGRES_PASSWORD={secrets.token_hex(32)}\n")
    try:
        fd = os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        parser.error(f"{args.output} already exists; refusing to overwrite secrets")
    with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as output:
        output.write(content)
    print(f"Created {args.output}. Keep it private and back up the encryption key separately.")
    print("The workspace token is PULSE_ADMIN_TOKEN in this file; enter it in the browser unlock form.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
