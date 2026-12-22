from contextlib import asynccontextmanager
from typing import Literal

import joblib
from fastapi import FastAPI, HTTPException, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

from ml.classifiers import gemini
from ml.classifiers.model import ARTIFACT, predict
from ml.classifiers.rules import allowed_labels
from ml.datasets.data import LABELS
from ml.preprocessing.merchant import parse


@asynccontextmanager
async def lifespan(app):
    if not ARTIFACT.exists():
        raise RuntimeError("Run python -m ml.training.train before starting the service")
    model = joblib.load(ARTIFACT)
    if set(model.classes_) != set(LABELS):
        raise RuntimeError("Category labels changed. Retrain the model.")
    app.state.model = model
    yield
    gemini.generate.cache_clear()


app = FastAPI(title="TraceMoney merchant categorisation", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    description: str = Field(min_length=1, max_length=256)
    direction: Literal["debit", "credit"] | None = None
    allow_gemini: bool = Field(default=False, strict=True)
    scope: str | None = Field(default=None, min_length=1, max_length=128)


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    return JSONResponse(status_code=422, content={"detail": "Invalid categorisation request"})


@app.get("/health")
def health():
    return {"status": "ready", "categories": len(app.state.model.classes_)}


@app.post("/predict")
def classify(body: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    result = predict(app.state.model, body.description)
    if result["category"] and result["category"] not in allowed_labels(body.direction):
        result.update(category=None, source="review", confidence=None, salary=False)
        return {**result, "gemini_available": False, "gemini_status": "conflict"}
    name = parse(body.description).merchant
    eligible = (result["source"] == "review" and body.direction is not None
                and gemini.eligible(body.description) and gemini.eligible(name))
    status = "local" if result["category"] else "ineligible"
    if eligible and body.allow_gemini:
        if not body.scope:
            raise HTTPException(422, "Missing cache scope")
        label, status = gemini.fallback(name, body.scope, body.direction)
        if label:
            result.update(category=label, source="gemini", confidence=None)
    elif eligible:
        status = "available" if gemini.configured() else "unconfigured"
    return {**result, "gemini_available": status == "available", "gemini_status": status}
