import os
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


class SecretStore:
    """Encrypt provider secrets at rest; local key files are a development convenience."""

    def __init__(self) -> None:
        key = settings.encryption_key
        if key is None:
            data_dir = Path(settings.data_dir)
            data_dir.mkdir(parents=True, exist_ok=True)
            key_path = data_dir / ".secret_key"
            try:
                key = key_path.read_text(encoding="ascii").strip()
            except FileNotFoundError:
                key = Fernet.generate_key().decode("ascii")
                try:
                    with key_path.open("x", encoding="ascii") as secret_file:
                        secret_file.write(key)
                except FileExistsError:
                    key = key_path.read_text(encoding="ascii").strip()
                if os.name != "nt":
                    key_path.chmod(0o600)
        try:
            self._cipher = Fernet(key.encode("ascii"))
        except (ValueError, TypeError) as exc:
            raise ValueError("PULSE_ENCRYPTION_KEY must be a valid Fernet key") from exc

    def encrypt(self, value: str) -> str:
        return self._cipher.encrypt(value.encode("utf-8")).decode("ascii")

    def decrypt(self, value: str) -> str:
        try:
            return self._cipher.decrypt(value.encode("ascii")).decode("utf-8")
        except (InvalidToken, ValueError) as exc:
            raise ValueError("Stored provider credential cannot be decrypted") from exc


secret_store = SecretStore()
