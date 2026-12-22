<div align="center">

# TraceMoney 💸
### AI-Powered Personal Finance Tracker for India

**Every rupee, finally explained.**

TraceMoney is a personal finance tracker for Indian spending and income.
The dashboard, transactions, budgets and analytics use Supabase. Ask
currently shows an example interface. Local and Gemini-assisted suggestions work in manual entry and reviewed SMS and CSV imports.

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

The local classifier supports 16 categories. To upgrade an existing database,
run [db/expand_categories.sql](db/expand_categories.sql) in the Supabase SQL
editor. This adds Income / Allowance, Rewards, Refunds and Investments. It
preserves existing IDs and transaction labels. Fresh installations include
the new categories. Retrain the local model and restart the service after upgrading.

Training uses synthetic fixtures, curated examples and
[Indian payment descriptions from eight MIT-licensed projects](ml/datasets/india/README.md).
The [Phase 3 interview notebook](docs/phase-3-study.md) covers the original
12-category implementation.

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

### Gemini-assisted categorisation

Set `GEMINI_API_KEY` in the **Python process environment** through a secret
manager and restart Uvicorn. Restrict the key to
`generativelanguage.googleapis.com`. Never expose it in a `NEXT_PUBLIC_`
variable or commit it. The default model is `gemini-3.1-flash-lite`. To change
it, run `ml/.venv/bin/python -m ml.api.models` and set `GEMINI_MODEL` to a
supported text Flash ID. The service checks the model before generating.

1. Review the names and remove sensitive data. Enable **Use Gemini when unsure**
   for this entry, SMS or CSV preview. The option resets after closing it.
2. Click **Suggest category** or suggest categories for a page of up to ten
   selected, valid rows with blank categories. The browser checks notes,
   history and merchant rules first. After local classification, only eligible
   uncertain names go to Gemini. Conflicting clues require manual review.
3. Inspect the source and category before saving. To try a synthetic example,
   enter **Blue Orchid Trattoria** as an expense. Results may vary.

Google receives the normalized name and payment direction. Names can identify
people. Keep assistance off for private inputs. The request excludes separate
note, date, amount, user ID and statement fields. Costs and processing terms
depend on the provider account. Credit and debit responses use separate
category lists. A bounded in-memory cache separates users, models and payment
directions. Uvicorn logs prompt token counts when reported by Google.

**Stop suggestions** prevents subsequent requests in the batch. A request
already sent to Google may complete. On quota or provider failures, remaining
rows use local checks. Unknown answers stay open for review. The test suite
simulates Gemini and requires no provider key.

### Reproduce the evaluation

Run `node ml/datasets/export.mjs` after `npm ci` to regenerate merchant counts
from isolated PostgreSQL fixtures. Train as above, then inspect the
[metrics](ml/evaluation/report.json) and [confusion matrix](ml/evaluation/confusion.svg).
No hosted database credentials are used by these steps.

| Classifier evaluation | Test predictions | Accuracy | Macro F1 |
|---|---:|---:|---:|
| Word and character features, grouped by merchant | 10,262 | 97.82% | 0.977 |
| Words only, same groups | 10,262 | 88.35% | 0.889 |

The loader retained 9,858 distinct public inputs and combined them with 404
project examples. Five folds hold out each of 8,803 groups once. A group
combines the same parsed merchant across payment methods and, for selected
brands, related names. Similar synthetic templates can still appear in
multiple folds. Rewards has only 18 examples and Refunds has 35.

The table scores each model's top prediction. Of 9,918 inputs without an exact
rule match, 9,589 met the 0.70 confidence threshold, including 9,519 correct
suggestions. The remaining 329 went to review. This synthetic evaluation
excludes payment direction, browser rules, personal history and Gemini.
It cannot establish accuracy on real bank statements.

## Data entry

Manual transactions, category corrections, recurring flags and filtered CSV
exports are available. Open **Import** to paste one completed INR payment alert
or preview a UTF-8, comma-separated statement (up to 2 MB and 1,000 rows).
Download the sample CSV on that page to check the layout. Use day-first or
ISO dates, a merchant or description, and either debit and credit columns
or an amount and a type. Kotak statements with separate amount and balance
directions use the transaction timestamp in IST. The preview flags differing
bank value dates. Changing a date clears its original time.

Review all rows before saving. The browser parses the input locally. Optional
suggestions use merchant names with the local classifier or previous choices.
For expenses, a clear payment note can distinguish groceries from shopping
at a mixed store. The browser checks the note, prior manual choices and shop
name before requesting an ML suggestion. Imported payment notes stay in the
preview. Manual transaction notes are saved as usual. The local model limits
credit suggestions to income, rewards, refunds and transfers. For example, a
restaurant credit alone is insufficient evidence for Food & Dining. A match on date, direction, amount and
merchant starts unchecked. Within one statement, distinct transaction times
distinguish repeated payments. Confirm genuine repeats yourself. Two independent
imports submitted simultaneously can still overlap. Test with redacted
samples first. Bank formats vary and automated checks use synthetic examples.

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
- [x] Local ML and Gemini-assisted categorisation
- [x] Import page (manual + SMS + CSV)
- [ ] Ask TraceMoney — Gemini RAG
- [x] Analytics page — live data
- [x] Budgets page — CRUD
- [ ] WhatsApp bot (Twilio)
- [ ] Demo mode
- [ ] Deploy to Vercel + Railway
- [ ] PDF bank statement parser

---

## 👤 Author

**Ved** — Data Science & ML, Final Year  


---


<div align="center">
  <strong>TraceMoney</strong> · Every rupee, finally explained.
</div>
