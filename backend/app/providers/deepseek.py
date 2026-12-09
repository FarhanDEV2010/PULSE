from app.providers.base import ProviderAdapter


class DeepSeekAdapter(ProviderAdapter):
    """DeepSeek's OpenAI-compatible chat transport. Content only, never hidden reasoning fields."""
