from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.routes import router
from app.core.config import settings
from app.core.logging import configure_logging
from app.core.security import SecurityMiddleware
from app.database.session import Base, engine
import app.database.models  # noqa: F401

configure_logging()


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Local convenience only; deployment runs explicit Alembic migrations.
    if settings.environment != "production" and settings.database_url.startswith("sqlite:"):
        Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="PULSE — AI Model Intelligence", version="0.1.0", lifespan=lifespan,
              description="Measure observable behavior under recorded test conditions; never hidden reasoning.")
app.add_middleware(SecurityMiddleware)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_credentials=False,
                   allow_methods=["GET", "POST", "OPTIONS"],
                   allow_headers=["Content-Type", "X-Pulse-Admin-Token"])
app.include_router(router, prefix="/api/v1")


@app.exception_handler(RequestValidationError)
async def safe_validation_error(_: Request, exc: RequestValidationError):
    # Pydantic's default 'input' values can echo an API key. Strip them and contexts entirely.
    errors = [{"loc": error["loc"], "msg": error["msg"], "type": error["type"]}
              for error in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(Exception)
async def safe_internal_error(_: Request, exc: Exception):
    import logging
    logging.getLogger("pulse").error("unhandled_application_error", extra={"exception_type":type(exc).__name__})
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/health")
def root_health():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "ok", "service": "pulse-api"}
