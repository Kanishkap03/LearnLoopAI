"""FastAPI application entrypoint for LearnLoop AI."""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Load backend/.env strictly on the server before importing services
_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)

from .database.db import init_db  # noqa: E402
from .routes import tutor, memory, analytics, materials, assessments  # noqa: E402
from .services.ai_service import ai_tutor_service  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="LearnLoop AI API",
    description="Backend API for Personal Study Tutor with Long-Term Learning Memory.",
    version="1.0.0",
    lifespan=lifespan,
)

origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tutor.router)
app.include_router(memory.router)
app.include_router(analytics.router)
app.include_router(materials.router)
app.include_router(assessments.router)


@app.get("/api/health", tags=["Health"])
async def health_check():
    status = ai_tutor_service.get_status()
    return {
        "status": "ok",
        "service": "learnloop-ai-backend",
        "llm_provider": status["provider"],
        "gemini_configured": status["gemini_configured"],
        "gemini_model": status["model"],
        "sdk_installed": status["sdk_installed"],
        "mode": status["mode"],
    }
