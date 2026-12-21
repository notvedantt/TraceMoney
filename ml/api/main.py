from contextlib import asynccontextmanager

import joblib
from fastapi import FastAPI, HTTPException, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

from ml.classifiers import gemini
from ml.classifiers.model import ARTIFACT, predict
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
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    description: str = Field(min_length=1, max_length=256)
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
    can_send = result["source"] == "review" and gemini.configured() and gemini.eligible(body.description)
    if can_send and body.allow_gemini:
        if not body.scope:
            raise HTTPException(422, "Missing cache scope")
        label = gemini.fallback(parse(body.description).merchant, body.scope)
        if label:
            result.update(category=label, source="gemini", confidence=None)
    return {**result, "gemini_available": can_send and not body.allow_gemini}
