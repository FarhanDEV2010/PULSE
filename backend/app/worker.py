"""Run `python -m app.worker` for the Redis execution mode.

Jobs are claimed atomically by their database state. A crash after a remote request may
have consumed credits; abandoned jobs must be reviewed rather than blindly retried.
"""
import asyncio
import logging

from redis import Redis

from app.core.config import settings
from app.core.logging import configure_logging
from app.services.experiments import execute_experiment
from app.services.jobs import QUEUE


def main():
    configure_logging()
    log = logging.getLogger("pulse.worker")
    client = Redis.from_url(settings.redis_url, decode_responses=True, socket_connect_timeout=5)
    log.info("worker_started")
    try:
        while True:
            item = client.blpop(QUEUE, timeout=5)
            if item:
                asyncio.run(execute_experiment(item[1]))
    except KeyboardInterrupt:
        log.info("worker_stopped")
    finally:
        client.close()


if __name__ == "__main__":
    main()
