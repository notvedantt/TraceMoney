"""Playwright-only app. Keep the real classifier and replace Gemini's HTTP transport."""
import json
from types import SimpleNamespace

import httpx

from ml.api.main import app
from ml.classifiers import gemini


def respond(request):
    assert request.headers["x-goog-api-key"] == "fixture-only"
    if request.method == "GET":
        return httpx.Response(200, json={
            "name": "models/gemini-test-flash", "supportedGenerationMethods": ["generateContent"]})
    body = json.loads(request.content)
    name = body["contents"][0]["parts"][0]["text"]
    if name == "azure taqueria":
        return httpx.Response(429)
    labels = body["generationConfig"]["responseSchema"]["properties"]["category"]["enum"]
    label = "Rewards" if "Rewards" in labels else "Health"
    return httpx.Response(200, json={"candidates": [
        {"content": {"parts": [{"text": json.dumps({"category": label})}]}}]})


client = httpx.Client(transport=httpx.MockTransport(respond))
gemini.httpx = SimpleNamespace(get=client.get, post=client.post, HTTPStatusError=httpx.HTTPStatusError,
                               HTTPError=httpx.HTTPError)
