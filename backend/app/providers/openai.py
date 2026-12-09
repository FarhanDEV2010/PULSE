from app.providers.base import ProviderAdapter


class OpenAIAdapter(ProviderAdapter):
    """OpenAI chat-completions transport; no model features or endpoint defaults are inferred."""
