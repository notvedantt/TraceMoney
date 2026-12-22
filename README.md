<div align="center">

# TraceMoney 💸
### AI-Powered Personal Finance Tracker for India

**Every rupee, finally explained.**

TraceMoney is a personal finance tracker for Indian spending and income.
The dashboard, transactions, budgets and analytics use Supabase. Ask
currently shows an example interface. Local category suggestions are available. Imports are planned.

</div>

## Run the core app

Use Node.js 24 and a **fresh development Supabase project**. Leave the original
project and the 341-row benchmark in `mock_data.sql` untouched.

1. Run [supabase_schema.sql](supabase_schema.sql) once in the new project's SQL editor.
2. Run `npm ci` and copy `.env.example` to `.env.local`. Set the project URL
   and public anon or publishable key. Never put a service role key in these fields.
3. Run `npm run dev`. Sign up a dedicated demo user and confirm the email if required.
4. In a private SQL editor copy of [db/demo.sql](db/demo.sql), replace the example
   UUID with the demo user's Auth ID and run once. The script requires an empty ledger.
5. Sign in and check the dashboard and transactions. The 2026 fixture includes
   2,920 purchases, 48 monthly entries and 36 budgets. It is synthetic and
   intentionally covers the entire year, including dates beyond today.

Run `npm test` for an isolated PostgreSQL test with simulated Auth identities.
It needs no Supabase credentials. See [CONTRIBUTING.md](CONTRIBUTING.md) for
branch conventions and pre-merge checks.

## Transaction categorisation

The [Phase 3 interview notebook](docs/phase-3-study.md) explains the commits,
design decisions, failure cases and experiments. The service uses only the
repository's synthetic fixtures and curated examples for training.

### Start the optional local service

Use Python 3.12 in the repository root. On Windows replace `python3.12` with
`py -3.12` and `ml/.venv/bin/python` with `ml\.venv\Scripts\python.exe`.

```sh
python3.12 -m venv ml/.venv
ml/.venv/bin/python -m pip install -r ml/requirements.txt
ml/.venv/bin/python -m ml.training.train
ml/.venv/bin/python -m pytest -q ml/tests
ml/.venv/bin/python -m uvicorn ml.api.main:app --host 127.0.0.1 --port 8010 --no-access-log
```

Keep the service running alongside `npm run dev` in a second terminal.
Next.js talks to the service through loopback. Set `ML_SERVICE_PORT` in
Next.js if you change the Uvicorn port. Do not expose the unauthenticated
Python service on a public interface. Training regenerates the ignored
`ml/model/classifier.joblib` from local data. Load only trusted artifacts.

1. Sign in, open Transactions and choose **Add transaction**.
2. Try **Swiggy** for a merchant rule or **Ganesh Pharmacy** for a model
   prediction. Click **Suggest category**. Choose **Use** to apply the result.
3. Override the category before saving if needed. Consistent manual choices for
   the same merchant and direction take priority on subsequent entries. Editing
   a category never retrains the global model.
4. Try **Zyqx** for manual review. Manual entry still works if Python is offline.

### Optional Gemini fallback

The default local flow requires no provider key. To test a fallback, configure
`GEMINI_API_KEY` in the **Python process environment** through a secret manager,
restricted to `generativelanguage.googleapis.com`. Never publish it in a
`NEXT_PUBLIC_` variable, commit it or paste it into chat. Run
`ml/.venv/bin/python -m ml.api.models` to check the available generation models,
select a supported text Flash model from [AI Studio](https://aistudio.google.com/),
and set `GEMINI_MODEL` to its exact ID without `models/`. Restart Uvicorn.
A short eligible name can be sent to Google only when local inference abstains
and the user explicitly requests it. Costs and data processing terms depend
on the provider account. Keep the fallback disabled for sensitive inputs.
Automated tests simulate Gemini responses. See [section 8 of the study guide](docs/phase-3-study.md#8-verify-the-live-gemini-fallback) for the live check and model setup.

### Reproduce the evaluation

Run `node ml/datasets/export.mjs` after `npm ci` to regenerate merchant counts
from isolated PostgreSQL fixtures. Train as above, then inspect the
[metrics](ml/evaluation/report.json) and [confusion matrix](ml/evaluation/confusion.svg).
No hosted database credentials are used by these steps.

| Classifier evaluation | Test predictions | Accuracy | Macro F1 |
|---|---:|---:|---:|
| Word and character features, grouped by merchant | 263 | 67.68% | 0.693 |
| Words only, same groups | 263 | 62.36% | 0.666 |
| Repeated rows, random split with 37 shared names | 706 | 97.73% | 0.873 |

Five folds give each synthetic or curated merchant one held-out prediction.
For the 188 names without rule matches, the model suggested 72 categories at
the 0.70 threshold. Of these, 70 were correct and 116 additional names went
to manual review. These figures exclude Gemini and personal history. Real
statement accuracy, API savings and RAG performance remain unmeasured.

## Data entry

Manual transactions, category corrections, recurring flags and filtered CSV
exports are available. SMS ingestion, bank statement import and automatic
bank connections are outside the current release.

## Planned Ask TraceMoney evaluation

Route exact amounts to SQL, comparisons to monthly summaries, and semantic
lookups to filtered pgvector results. Use local MiniLM embeddings. Limit
Gemini context to the necessary records and include budgets for advice.
Compare against a synthetic full-context baseline on held-out questions.
Report correctness, prompt tokens, calls, latency and cache hits separately.

## 🗺️ Roadmap

- [x] Supabase schema + mock dataset
- [x] Next.js scaffold + auth
- [x] Dashboard page — live data
- [x] Transactions page — live data
- [x] Local ML categorisation and optional Gemini fallback
- [ ] Import page (manual + SMS + CSV)
- [ ] Ask TraceMoney — Gemini RAG
- [x] Analytics page — live data
- [x] Budgets page — CRUD
- [ ] WhatsApp bot (Twilio)
- [ ] Demo mode
- [ ] Deploy to Vercel + Railway
- [ ] PDF bank statement parser

---

## Author and ownership

Created by [Vedant Kalas](https://github.com/notvedantt) · Data Science & ML

Copyright © 2026 Vedant Kalas. **All rights reserved.** See the
[usage and permissions notice](LICENSE) before reusing TraceMoney.
Third-party materials retain their own licenses.

---


<div align="center">
  <strong>TraceMoney</strong> · Every rupee, finally explained.
</div>
