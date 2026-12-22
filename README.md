# TraceMoney

**A personal finance tracker for India with optional transaction categorisation.** Record payments in rupees, compare spending with monthly limits, and see which merchants drove a change. You can use the full ledger without running a model or setting up a Gemini account.

[Product tour](#product-tour) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Model results](#model-results) · [Tests](#tests) · [Development status](#development-status)

![TraceMoney dashboard for December 2026 showing expenses, savings, category shares and budget progress](docs/screens/dashboard.png)

*The screenshots use the app on main with a local simulation of Supabase and synthetic transactions. No customer records or bank connections were used.*

## Product tour

In this demo, monthly income is **₹48,000** and spending is **₹18,548**. That leaves **₹29,452** in net savings. Shopping accounts for ₹6,094, or about a third of all spending. The four budgeted categories cover ₹14,495 of expenses, so the budget total is smaller than total spending.

| [Transactions](docs/screens/transactions.png) | [Budgets](docs/screens/budgets.png) |
| --- | --- |
| ![Ledger with date, category and payment filters](docs/screens/transactions.png) | ![Monthly limits and remaining amounts for four categories](docs/screens/budgets.png) |
| Search by merchant, filter by date, category or direction, then export matching rows as CSV. | Set a category limit, edit it as plans change and check how much remains. |

### What changed this month?

Open **Analytics** to compare six months of expenses. Select a category to inspect merchants or select a day to see its total. For a partial month, the comparison uses the same elapsed days in the previous month. Here, spending through 23 December is ₹708 below the first 23 days of November.

![Analytics showing the six-month trend, category comparisons, daily spending and recurring payments](docs/screens/analytics.png)

### Try a transaction

1. In **Budgets**, set a monthly Food & Dining limit. Note the remaining amount.
2. In **Transactions → Add transaction**, enter Swiggy, ₹250, today's date and a debit. Choose Food & Dining manually or try **Suggest category** with the [local service](#local-categorisation) running.
3. Review the category, save, and return to the dashboard. Spending increases by ₹250 and the remaining food budget falls by ₹250.
4. Edit the amount to ₹200. The budget should regain ₹50. Filter the ledger to Swiggy and use **Export CSV** to verify the corrected entry.

## Quick start

Use **Node.js 24**, npm and a fresh development Supabase project. **Python 3.12** is optional for the web app and required for the classifier and full browser test suite.

### 1. Install the web app

```sh
git clone https://github.com/notvedantt/TraceMoney.git
cd TraceMoney
npm ci
```

In the new project's SQL editor, run [supabase_schema.sql](supabase_schema.sql) once. It defines the tables, categories and row-level security policies. Use an empty project and keep the original database and [benchmark fixture](mock_data.sql) untouched.

### 2. Connect Supabase

Copy [.env.example](.env.example) to `.env.local` in the repository root. Use `cp .env.example .env.local` in a shell or `Copy-Item .env.example .env.local` in PowerShell.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

These values reach the browser. Keep service-role keys, provider secrets, account data and bank exports out of the repository. Restart the web app after changing the environment.

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000), sign up with a dedicated demo account, confirm your email if prompted and sign in. You can start entering transactions immediately.

### 3. Optional demo data

For a populated dashboard, use a **new account with an empty ledger**. In a private SQL editor copy of [db/demo.sql](db/demo.sql), replace the placeholder UUID with that account's Supabase Auth ID and run it once. Keep the edited copy private.

The fixture creates 2,920 purchases, 48 monthly entries and 36 budgets across 2026. Choose a populated month on the dashboard. Current-month totals stop at today's date in India, even when the fixture contains future payments.

## How it works

```mermaid
flowchart TD
    UI["Browser · Next.js and React"] -->|Sign in| Auth["Supabase Auth"]
    UI -->|Save or edit| App["Next.js server actions"]
    App -->|User session| DB["PostgreSQL · row-level security"]
    DB -->|User-scoped records| Reports["Dashboard · budgets · analytics"]
    Reports --> UI
    UI -->|Suggest category| API["Authenticated POST /api/categorise"]
    API -->|Loopback| ML["FastAPI · rules and local model"]
    ML -->|Eligible name with explicit approval| G["Optional Gemini fallback"]
    ML -->|Suggestion or manual review| UI
```

| Layer | Implementation |
| --- | --- |
| Web | [Next.js App Router](app), React, TypeScript, Tailwind CSS and Lucide icons |
| Ledger | [Input validation, CSV export and personal category history](lib/ledger.ts) |
| Monthly reporting | [Paginated queries](lib/monthly.ts), [budget arithmetic](lib/budgets.ts), [dashboard summaries](lib/dashboard.ts) and [spending trends](lib/analytics.ts) |
| Storage | [Supabase clients](lib/supabase) and [PostgreSQL schema](supabase_schema.sql) |
| Categorisation | [Next.js route](app/api/categorise/route.ts), [FastAPI](ml/api/main.py), [merchant parser](ml/preprocessing/merchant.py), [rules](ml/classifiers/rules.py) and [scikit-learn model](ml/classifiers/model.py) |

The app separates credits from debits and sums amounts in integer paise. Only debits count against category budgets. The dashboard calculates savings from recorded income and expenses. A recurring flag marks an entry for analysis and does not initiate a payment.

## Local categorisation

The editor first looks for a consistent manual choice for the same merchant and transaction direction in the user's loaded history. Conflicting choices leave the decision to the suggestion flow. Corrections do not retrain the shared model.

1. The signed-in editor sends a merchant description to the web API. The server calls the local Python service.
2. Merchant rules run first. For an unmatched name, a calibrated linear SVM scores word and character TF-IDF features across 12 categories.
3. A model score of at least **0.70** produces a suggestion. Lower scores leave the choice to the user, with an optional Gemini request for eligible names.
4. Select **Use** to apply a suggestion, or pick another category before saving. Manual entry still works with the service offline.

### Start the service

Run the following from the repository root in a second terminal. Keep the web app running.

```sh
python3.12 -m venv ml/.venv
ml/.venv/bin/python -m pip install -r ml/requirements.txt
ml/.venv/bin/python -m ml.training.train
ml/.venv/bin/python -m uvicorn ml.api.main:app --host 127.0.0.1 --port 8010 --no-access-log
```

<details>
<summary>Windows PowerShell commands</summary>

```powershell
py -3.12 -m venv ml/.venv
ml\.venv\Scripts\python.exe -m pip install -r ml/requirements.txt
ml\.venv\Scripts\python.exe -m ml.training.train
ml\.venv\Scripts\python.exe -m uvicorn ml.api.main:app --host 127.0.0.1 --port 8010 --no-access-log
```

</details>

Check [the local health endpoint](http://127.0.0.1:8010/health) for a ready status and category count. Try **Swiggy** for a rule, **Ganesh Pharmacy** for a model prediction and **Zyqx** for manual review.

Training creates an ignored `ml/model/classifier.joblib`. Load only trusted artifacts. FastAPI has no user authentication, so keep it on loopback. If you change its port, set `ML_SERVICE_PORT` in the Next.js server environment to match.

<details>
<summary>API contract and optional Gemini setup</summary>

| Endpoint | Purpose |
| --- | --- |
| `POST /api/categorise` | Next.js requires a signed-in user and JSON such as `{"merchant":"Swiggy"}`. The trimmed merchant must be 1–160 characters. |
| `GET /health` | FastAPI reports readiness and the number of model classes. |
| `POST /predict` | Internal FastAPI endpoint. Returns the category, source, confidence and review flags. |

The web route returns 400 for invalid merchant input, 401 for a missing session, 415 for a non-JSON request and 503 when the local service cannot respond successfully.

Gemini is optional. To enable it, supply `GEMINI_API_KEY` to the **Python process only** using a secret manager. Restrict it to `generativelanguage.googleapis.com`. Run `ml/.venv/bin/python -m ml.api.models` to list available models. Set `GEMINI_MODEL` to a supported Flash text model ID without the `models/` prefix and restart Uvicorn.

When local inference abstains, the user can explicitly approve a request for an eligible short merchant name. The [fallback](ml/classifiers/gemini.py) sends the parsed name to Google and partitions its in-memory cache by user. Leave it disabled for sensitive inputs. Provider terms and costs apply. See the [live verification guide](docs/phase-3-study.md#8-verify-the-live-gemini-fallback).

</details>

## Model results

The [main-branch report](ml/evaluation/report.json) uses synthetic fixtures and curated merchant names. The most useful comparison holds out entire merchant names. Across five folds, the same name never appears on both sides of a grouped split.

| Evaluation | Predictions | Accuracy | Macro F1 |
| --- | ---: | ---: | ---: |
| Word and character features, grouped by merchant | 263 | 67.68% | 0.693 |
| Words only, same groups | 263 | 62.36% | 0.666 |
| Random row split with 37 overlapping names | 706 | 97.73% | 0.873 |

The random split lets the classifier see repeated merchants during training, which inflates the score for new-name prediction. Among **188** names missed by rules, the threshold admitted **72** suggestions. **70** were correct, **2** were wrong and **116** names remained for review. This measures the local model on the supplied examples. Real statement accuracy, personal history, Gemini performance and API savings remain unmeasured.

<details>
<summary>Inspect the confusion matrix and reproduce the evaluation</summary>

![Five-fold confusion matrix for 12 categories. Rows are actual categories and columns are predictions.](ml/evaluation/confusion.svg)

After installing both sets of dependencies, run these commands from the root. The export uses isolated PostgreSQL fixtures and needs no hosted database credentials.

```sh
node ml/datasets/export.mjs
git diff --exit-code ml/datasets/fixtures.json
ml/.venv/bin/python -m ml.training.train
```

Inspect the [report](ml/evaluation/report.json), [matrix](ml/evaluation/confusion.svg) and [experiment notes](docs/phase-3-study.md). On Windows substitute `ml\.venv\Scripts\python.exe` for the Python path.

</details>

## Tests

Install the [local classifier](#start-the-service) dependencies and train the model first. Stop development servers before the browser tests. Run from the project root.

```sh
npm run typecheck
npm test
ml/.venv/bin/python -m pytest -q ml/tests
npx playwright install chromium
npm run test:e2e
npm run build
```

The database tests use isolated PostgreSQL with simulated identities. Playwright starts a local Supabase simulation on port 4067, Next.js on 4088 and FastAPI on 8011 with Gemini disabled. The browser suite exercises sign-in, ledger changes, suggestions, CSV export, budgeting and protected routes. Verify real Supabase authentication and row-level permissions separately before deployment.

For a local production build, run `npm start` after `npm run build`. The optional classifier still needs to be reachable from the Next.js process on loopback. See [Core checks](.github/workflows/ci.yml) and [contribution guidelines](CONTRIBUTING.md).

## Development status

| Scope | Status |
| --- | --- |
| Main branch | Manual transactions, filtered CSV export, budgets, analytics, profile settings, local category suggestions and an optional Gemini fallback |
| [Import development branch](https://github.com/notvedantt/TraceMoney/tree/feat/transaction-import) | Reviewed SMS and CSV imports and an expanded 16-category model. These changes have not landed on main. |
| [Gemini-assisted imports, PR #10](https://github.com/notvedantt/TraceMoney/pull/10) | Extends suggestions to statement review. Its [separate evaluation](https://github.com/notvedantt/TraceMoney/blob/90031d1ceccbb824a1818e95bb44bfb0f6a05c94/ml/evaluation/report.json) uses 10,262 held-out examples and a different dataset. |
| Ask TraceMoney | Example interface. Answers grounded in a user's ledger are planned. |
| Future work | PDF statement parsing, WhatsApp integration and hosted deployment. There is no automatic bank connection on main. |

The planned Ask evaluation would route exact totals to SQL, comparisons to monthly summaries and semantic lookups to filtered vector search. The goal is to compare answer quality, latency, tokens and provider calls on held-out synthetic questions before enabling real account queries.

## Author and ownership

Created by [Vedant Kalas](https://github.com/notvedantt) · Data Science & ML

Copyright © 2026 Vedant Kalas. **All rights reserved.** See the [usage and permissions notice](LICENSE). Third-party materials retain their own licenses.
