<div align="center">

# TraceMoney 💸
### AI-Powered Personal Finance Tracker for India

**Every rupee, finally explained.**

TraceMoney is a personal finance tracker for Indian spending and income.
The dashboard and transaction list use Supabase. Analytics, budgets and Ask
currently show example interfaces. The ML service and imports are planned.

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

## Product plans

The following features and architecture describe the target system. Model
accuracy and token savings remain unmeasured.

## 📌 Problem Statement

Individuals lose control over spending because transactions are scattered across UPI apps, cards, wallets, and subscriptions — with no single, simple view of everyday expenses in plain language.

> **Itch Score: 90.5 / 100 · TAM Score: 10/10 · Frequency: 8/10**

---

## ✨ Features

| Feature | Description |
|---|---|
| 🏠 **Unified Dashboard** | All spending across GPay, PhonePe, HDFC, Paytm in one view |
| 🤖 **Hybrid ML Categorisation** | Rule-based + TF-IDF SVM classifier + Gemini fallback |
| 📥 **3-way Data Ingestion** | Manual entry, SMS paste parser, bank statement CSV upload |
| 💬 **Ask TraceMoney** | Plain language financial Q&A powered by Gemini RAG |
| 📊 **Analytics** | Month-over-month trends, daily heatmap, subscription tracker |
| 🎯 **Budgets** | Monthly limits per category with overspend alerts |
| 📱 **WhatsApp Bot** | Same AI assistant accessible via WhatsApp (Twilio) |
| 🔒 **Secure by design** | RLS on all tables, no bank credentials stored, consent-based |

---

## 🧠 ML / NLP Architecture

The core of TraceMoney is a **3-layer hybrid transaction categorisation pipeline** — no single point of AI dependency.

```
Raw transaction string  e.g. "UPI/SWIGGY*388389/MUMBAI"
          │
          ▼
┌─────────────────────────────┐
│  Layer 1 — NLP Preprocessing │
│  Regex extraction            │
│  Text normalisation          │
│  Merchant name resolution    │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  Layer 2 — Rule-based Lookup │   ← 50+ Indian merchants mapped
│  Known merchant → instant    │   ← Free, 0ms, no API call
│  category                    │
└────────────┬────────────────┘
             │ Cache miss
             ▼
┌─────────────────────────────┐
│  Layer 3 — ML Classifier     │   ← Trained on real transaction data
│  TF-IDF vectorisation        │   ← LinearSVC
│  confidence ≥ 0.70 → accept  │   ← Served via FastAPI
└────────────┬────────────────┘
             │ confidence < 0.70
             ▼
┌─────────────────────────────┐
│  Layer 4 — Gemini Fallback   │   ← Last resort only
│  Structured JSON output      │   ← Result cached for future
└─────────────────────────────┘
```

### NLP Pipeline Steps
1. **Regex extraction** — pull merchant, amount, ref, city from raw UPI string
2. **Text normalisation** — lowercase, strip noise codes, remove refs
3. **Merchant resolution** — `MCDONALDS*7834` → `McDonald's`
4. **Recurring detection** — flag ACH/, ECS, MONTHLY patterns
5. **Salary detection** — NEFT/SALARY, PAYROLL keywords
6. **TF-IDF + bigrams** — vectorise normalised merchant text
7. **LinearSVC classification** — predict category with confidence score

### Proposed model
```
Training data:  341 labelled Indian UPI transactions
Features:       TF-IDF with bigrams, max 5000 features
Model:          LinearSVC (C=1.0)
Evaluation:     held-out accuracy and macro F1
Classes:        12 spending categories
```

---

## 📥 Data Ingestion

Three ways to get transactions into TraceMoney:

### 1. Manual Entry
Add transactions one by one — merchant, amount, date, source. Auto-categorised on save.

### 2. SMS Paste Parser
Paste any UPI bank alert SMS. NLP extracts amount, merchant, date, account automatically.

Supported formats:
```
HDFC:  "₹342.00 debited from A/c XX1234 on 23-05-26 to VPA swiggy@icici Ref No 388389"
SBI:   "Your A/c XXXXX1234 debited by Rs 180.00 on 21-05-2026 by UPI Ref No 123456"
ICICI: "ICICI Bank: Rs 499.00 debited from XX1234 on 03-May-26. Info: NETFLIX*MONTHLY"
```

### 3. Bank Statement CSV Upload
Upload exported CSV from your bank. Supported banks:

| Bank | Format | Status |
|---|---|---|
| HDFC | CSV | ✅ Supported |
| ICICI | CSV | ✅ Supported |
| SBI | XLS/CSV | ✅ Supported |
| Axis | CSV | ✅ Supported |
| Kotak | CSV | ✅ Supported |

---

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
- [ ] ML categorisation pipeline
- [ ] Import page (manual + SMS + CSV)
- [ ] Ask TraceMoney — Gemini RAG
- [ ] Analytics page — live data
- [ ] Budgets page — CRUD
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
