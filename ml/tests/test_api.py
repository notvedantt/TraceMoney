import httpx
import pytest


from ml.api.main import app
from ml.classifiers import gemini


pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return 'asyncio'


@pytest.fixture
async def client(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    gemini.verify_model.cache_clear()
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url='http://127.0.0.1') as api:
            yield api


async def test_local(client):
    assert (await client.get("/health")).json() == {"status": "ready", "categories": 16}
    for name, source in [("UPI/SWIGGY*388389", "rule"), ("Ganesh Pharmacy", "model"), ("Zyqx", "review")]:
        response = await client.post("/predict", json={"description": name})
        assert response.json()["source"] == source
        assert response.headers["cache-control"] == "no-store"
    for text in [" ", "a" * 257]:
        assert (await client.post("/predict", json={"description": text})).status_code == 422


async def test_optional_fallback(client, monkeypatch):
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
    assert (await client.post("/predict", json=body)).json()["gemini_available"]
    body["allow_gemini"] = True
    for name in ["Zyqx/123456", "UPI/name@bank", "Swiggy"]:
        await client.post("/predict", json={**body, "description": name})
    assert not sent
    for scope in ["private-scope", "private-scope", "other-scope"]:
        result = (await client.post("/predict", json={**body, "scope": scope})).json()
        assert result["source"] == "gemini" and result["confidence"] is None
    assert len(sent) == 2 and "private-scope" not in str(sent)
    assert sent[0]["contents"][0]["parts"] == [{"text": "zyqx"}]


async def test_unavailable_model(client, monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fixture-only")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-retired-flash")
    def missing(url, **kwargs):
        return httpx.Response(404, request=httpx.Request("GET", url))
    monkeypatch.setattr(httpx, "get", missing)
    result = await client.post("/predict", json={"description": "Zyqx", "scope": "a", "allow_gemini": True})
    assert result.json()["source"] == "review"


async def test_catalog_only_lists_generation_models():
    from ml.api.models import available

    def respond(request):
        if "pageToken" in request.url.params:
            return httpx.Response(200, json={"models": [
                {"name": "models/gemini-test-flash", "supportedGenerationMethods": ["generateContent"]}]})
        return httpx.Response(200, json={"models": [
            {"name": "models/gemini-text-flash", "supportedGenerationMethods": ["embedContent"]},
            {"name": "models/gemini-pro", "supportedGenerationMethods": ["generateContent"]}],
            "nextPageToken": "second"})

    with httpx.Client(transport=httpx.MockTransport(respond)) as api:
        assert list(available(api)) == ["gemini-test-flash"]


@pytest.mark.parametrize("payload", [
    {"candidates": []},
    {"candidates": [{"content": {"parts": [{"text": "bad json"}]}}]},
    {"candidates": [{"content": {"parts": [{"text": '{"category":"Invalid"}'}]}}]},
])
async def test_malformed_provider_results_require_review(client, monkeypatch, payload):
    monkeypatch.setenv("GEMINI_API_KEY", "fixture-only")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-test-flash")
    monkeypatch.setattr(gemini, "verify_model", lambda model: None)
    monkeypatch.setattr(httpx, "post", lambda url, **kw:
                        httpx.Response(200, request=httpx.Request("POST", url), json=payload))
    response = await client.post("/predict", json={"description": "Zyqx", "scope": "a", "allow_gemini": True})
    assert response.json()["source"] == "review"


async def test_direction_limits_suggestions(client, monkeypatch):
    monkeypatch.setattr(gemini, 'configured', lambda: True)
    monkeypatch.setattr(gemini, 'fallback', lambda *args: pytest.fail('Unexpected external fallback'))
    for text, direction, expected in [
        ('Salary', 'debit', None), ('Cashback', 'debit', None), ('Refund', 'debit', None),
        ('Zyqx', 'credit', None), ('Swiggy', 'credit', None), ('Ganesh Pharmacy', 'credit', None),
        ('Salary', 'credit', 'Income / Allowance'), ('Bank transfer', 'credit', 'Transfers'),
        ('Cashback', 'credit', 'Rewards'), ('Refund', 'credit', 'Refunds'),
        ('Zerodha', 'debit', 'Investments')
    ]:
        response = await client.post('/predict', json={
            'description': text, 'direction': direction, 'allow_gemini': True, 'scope': 'local'
        })
        assert response.json()['category'] == expected
        assert not response.json()['gemini_available']
    assert (await client.post('/predict', json={'description':'Salary', 'direction':'other'})).status_code == 422
