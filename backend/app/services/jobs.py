"""Job dispatch. SQLite/in-process mode is for local single-process use."""
from redis import Redis
from redis.exceptions import RedisError

from app.core.config import settings

QUEUE = "pulse:experiments"


def enqueue(experiment_id: str) -> None:
    client = Redis.from_url(settings.redis_url, socket_connect_timeout=3, socket_timeout=3)
    try:
        client.rpush(QUEUE, experiment_id)
    finally:
        client.close()
