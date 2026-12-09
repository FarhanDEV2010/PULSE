import json
from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from typing import Any

import httpx


class ProviderError(Exception):
    def __init__(self, message: str, status_code: int | None = None, category: str = "provider_error"):
        super().__init__(message)
        self.status_code = status_code
        self.category = category


class UnsupportedOperation(ProviderError):
    pass


class Provider(ABC):
    @abstractmethod
    async def generate(self, prompt: str, parameters: dict | None = None) -> dict[str, Any]: ...

    @abstractmethod
    def generate_stream(self, prompt: str, parameters: dict | None = None) -> AsyncIterator[str]: ...

    @abstractmethod
    async def list_models(self) -> list[str]: ...

    @abstractmethod
    async def validate_connection(self) -> dict[str, Any]: ...

    @abstractmethod
    def get_capabilities(self) -> dict[str, Any]: ...


class ProviderAdapter(Provider):
    """Transport support is not evidence of a particular model's capabilities.

    base_url is the complete API prefix, e.g. a user-specified '/v1' or '/api/v4'.
    No path, model, endpoint or pricing defaults are imposed on remote providers.
    """

    def __init__(self, base_url: str, api_key: str, model: str, timeout: float = 60.0):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout

    def get_capabilities(self) -> dict[str, Any]:
        return {"adapter_operations": ["generate", "generate_stream", "list_models", "validate_connection"],
                "model_features": {}, "source": "Unknown until explicitly configured or observed"}

    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}

    def endpoint(self, suffix: str) -> str:
        return f"{self.base_url}/{suffix.lstrip('/')}"

    @staticmethod
    def _token_count(value: Any) -> int | None:
        return value if type(value) is int and value >= 0 else None

    async def generate(self, prompt: str, parameters: dict | None = None) -> dict[str, Any]:
        try:
            async with httpx.AsyncClient(timeout=self.timeout, follow_redirects=False) as client:
                response = await client.post(
                    self.endpoint("chat/completions"), headers=self.headers(),
                    json={"model": self.model, "messages": [{"role": "user", "content": prompt}],
                          **(parameters or {})},
                )
            if response.is_error or response.is_redirect:
                raise ProviderError(f"Provider returned HTTP {response.status_code}", response.status_code)
            payload = response.json()
            content = payload["choices"][0]["message"]["content"]
            if not isinstance(content, str):
                raise ProviderError("Provider returned unsupported response content")
            usage = payload.get("usage") or {}
            return {"text": content,
                    "input_tokens": self._token_count(usage.get("prompt_tokens")),
                    "output_tokens": self._token_count(usage.get("completion_tokens")),
                    "provider_metadata": {"finish_reason": payload["choices"][0].get("finish_reason"),
                                          "reported_model": payload.get("model"),
                                          "system_fingerprint": payload.get("system_fingerprint")}}
        except ProviderError:
            raise
        except httpx.TimeoutException as exc:
            raise ProviderError("Provider request timed out", category="timeout") from exc
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError, AttributeError) as exc:
            raise ProviderError(f"Invalid or unavailable provider response ({type(exc).__name__})") from exc

    async def validate_connection(self) -> dict[str, Any]:
        try:
            models = await self.list_models()
            return {"ok": True, "models": models, "message": "Model listing succeeded; generation capabilities are not yet verified"}
        except UnsupportedOperation as exc:
            return {"ok": False, "unsupported": True, "message": str(exc)}
        except ProviderError as exc:
            return {"ok": False, "message": str(exc), "status_code": exc.status_code}

    async def list_models(self) -> list[str]:
        try:
            async with httpx.AsyncClient(timeout=min(self.timeout, 15), follow_redirects=False) as client:
                response = await client.get(self.endpoint("models"), headers=self.headers())
            if response.status_code in {404, 405, 501}:
                raise UnsupportedOperation("This endpoint does not support model listing; register model identifiers manually", response.status_code)
            if response.is_error or response.is_redirect:
                raise ProviderError(f"Connection test returned HTTP {response.status_code}", response.status_code)
            payload = response.json()
            if not isinstance(payload.get("data"), list):
                raise ProviderError("Provider model list has an unsupported format")
            return [item["id"] for item in payload["data"]
                    if isinstance(item, dict) and isinstance(item.get("id"), str)]
        except ProviderError:
            raise
        except (httpx.HTTPError, ValueError, TypeError, AttributeError) as exc:
            raise ProviderError(f"Connection test failed ({type(exc).__name__})") from exc

    async def generate_stream(self, prompt: str, parameters: dict | None = None) -> AsyncIterator[str]:
        finished = False
        try:
            async with httpx.AsyncClient(timeout=self.timeout, follow_redirects=False) as client:
                async with client.stream(
                    "POST", self.endpoint("chat/completions"), headers=self.headers(),
                    json={"model": self.model, "messages": [{"role": "user", "content": prompt}],
                          **(parameters or {}), "stream": True},
                ) as response:
                    if response.is_error or response.is_redirect:
                        raise ProviderError(f"Provider returned HTTP {response.status_code}", response.status_code)
                    async for line in response.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        data = line[5:].strip()
                        if data == "[DONE]":
                            return
                        try:
                            chunk = json.loads(data)
                            if "error" in chunk:
                                raise ProviderError("Provider reported an error during streaming")
                            if not chunk.get("choices"):
                                continue  # optional usage-only event
                            choice = chunk["choices"][0]
                            finished |= choice.get("finish_reason") is not None
                            text = choice.get("delta", {}).get("content")
                            if isinstance(text, str) and text:
                                yield text
                        except (ValueError, KeyError, IndexError, TypeError, AttributeError) as exc:
                            raise ProviderError("Malformed provider stream event") from exc
            if not finished:
                raise ProviderError("Provider stream ended without a completion marker")
        except ProviderError:
            raise
        except httpx.TimeoutException as exc:
            raise ProviderError("Provider stream timed out", category="timeout") from exc
        except httpx.HTTPError as exc:
            raise ProviderError(f"Provider stream failed ({type(exc).__name__})") from exc


def get_adapter(kind: str, base_url: str, api_key: str, model: str,
                timeout: float = 60.0) -> Provider:
    from app.providers.openai import OpenAIAdapter
    from app.providers.deepseek import DeepSeekAdapter
    adapters = {"openai": OpenAIAdapter, "deepseek": DeepSeekAdapter,
                "openai_compatible": ProviderAdapter}
    if kind not in adapters:
        raise ValueError("Unsupported provider adapter")
    return adapters[kind](base_url, api_key, model, timeout)
