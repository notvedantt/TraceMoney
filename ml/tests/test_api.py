import httpx
import pytest
from fastapi.testclient import TestClient

from ml.api.main import app
from ml.classifiers import gemini


@pytest.fixture
def client(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    gemini.verify_model.cache_clear()
    with TestClient(app) as client:
        yield client


def test_local(client):
    assert client.get("/health").json() == {"status": "ready", "categories": 12}
    for name, source in [("UPI/SWIGGY*388389", "rule"), ("Ganesh Pharmacy", "model"), ("Zyqx", "review")]:
        response = client.post("/predict", json={"description": name})
        assert response.json()["source"] == source
        assert response.headers["cache-control"] == "no-store"
    for text in [" ", "a" * 257]:
        assert client.post("/predict", json={"description": text}).status_code == 422


def test_optional_fallback(client, monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fixture-only")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-test-flash")
    sent = []

    def catalog(url, **kwargs):
        return httpx.Response(200, request=httpx.Request("GET", url), json={
            "name": "models/gemini-test-flash", "supportedGenerationMethods": ["generateContent"]})

    def generate(url, **kwargs):
        sent.append(kwargs["json"])
        return httpx.Response(200, request=httpx.Request("POST", url), json={
            "candidates": [{"content": {"parts": [{"text": '{"category":"Others"}'}]}}]})

    monkeypatch.setattr(httpx, "get", catalog)
    monkeypatch.setattr(httpx, "post", generate)
    body = {"description": "Zyqx", "scope": "private-scope"}
    assert client.post("/predict", json=body).json()["gemini_available"]
    body["allow_gemini"] = True
    for name in ["Zyqx/123456", "UPI/name@bank", "Swiggy"]:
        client.post("/predict", json={**body, "description": name})
    assert not sent
    for scope in ["private-scope", "private-scope", "other-scope"]:
        result = client.post("/predict", json={**body, "scope": scope}).json()
        assert result["source"] == "gemini" and result["confidence"] is None
    assert len(sent) == 2 and "private-scope" not in str(sent)
    assert sent[0]["contents"][0]["parts"] == [{"text": "zyqx"}]


def test_unavailable_model(client, monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fixture-only")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-retired-flash")
    def missing(url, **kwargs):
        return httpx.Response(404, request=httpx.Request("GET", url))
    monkeypatch.setattr(httpx, "get", missing)
    result = client.post("/predict", json={"description": "Zyqx", "scope": "a", "allow_gemini": True})
    assert result.json()["source"] == "review"
