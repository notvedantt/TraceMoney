"""Read-only discovery for the optional Gemini integration. Never print headers."""
import os

import httpx

from ml.classifiers.gemini import BASE, headers


def available(client):
    params = {"pageSize": 100}
    while True:
        response = client.get(f"{BASE}/models", params=params)
        response.raise_for_status()
        body = response.json()
        for model in body.get("models", []):
            name = model["name"].removeprefix("models/")
            if (name.startswith("gemini-") and "flash" in name
                    and "generateContent" in model.get("supportedGenerationMethods", [])):
                yield name
        if not body.get("nextPageToken"):
            break
        params["pageToken"] = body["nextPageToken"]


if __name__ == "__main__":
    if not os.getenv("GEMINI_API_KEY"):
        raise SystemExit("GEMINI_API_KEY is not configured for this process.")
    try:
        with httpx.Client(headers=headers(), timeout=8) as client:
            for name in sorted(set(available(client))):
                print(name)
    except httpx.HTTPStatusError as exc:
        raise SystemExit(f"Model catalog returned HTTP {exc.response.status_code}.") from None
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise SystemExit("Could not read the Gemini model catalog.") from None
