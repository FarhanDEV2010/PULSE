FROM python:3.12-slim-bookworm

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    PULSE_DATA_DIR=/app/data

WORKDIR /app/backend
RUN useradd --uid 10001 --create-home --shell /usr/sbin/nologin pulse \
    && mkdir -p /app/data /app/backend/data \
    && chown -R pulse:pulse /app

# Deliberately copy application inputs only, not the host database, tests, or .env.
COPY --chown=pulse:pulse backend/pyproject.toml ./pyproject.toml
COPY --chown=pulse:pulse backend/app ./app
COPY --chown=pulse:pulse backend/alembic.ini ./alembic.ini
COPY --chown=pulse:pulse backend/migrations ./migrations
RUN python -m pip install .

USER pulse
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--timeout-graceful-shutdown", "30"]
