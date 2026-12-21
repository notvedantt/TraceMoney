# Phase 3 interview notebook

Each numbered section corresponds to one commit, in order. Use the commit subjects
to find them even after a rebase changes their IDs.

```sh
git log --reverse --format='%h %s' --grep='phase 3'
git show <commit>
```

## 1. Prepare the data and normalize merchants

**Question. Why didn't you train on all 3,309 transaction rows?**

Running the two SQL fixtures in separate temporary PGlite databases produced 341
rows with 41 normalized merchants and 2,968 with 16. Together they covered 45
distinct merchant names and just ten categories. Food alone accounts for 187 of
341 rows in the older fixture. A random split would often put the same merchant
on both sides and repeatedly reward memorizing a few brands.

I collapsed repeat names after resolving aliases, kept the frequencies for the
audit and added 218 hand-authored synthetic examples, including Education and
Travel. The training set has 263 distinct names in 12 categories. The extra
examples are curated, often much more descriptive than a bank statement.
Performance on this collection cannot establish accuracy on real statements.

**Question. Which fields go into the model?**

Only normalized merchant text. For example, UPI/SWIGGY*388389/MUMBAI becomes
swiggy. Amount, reference, city and recurring or salary indicators can be parsed
locally but never enter the feature matrix. Removing digits indiscriminately
would damage brands such as 1mg. An opaque payment address can yield no usable
name, so the application must support manual review.

**Study exercise.** From the repository root run the commands below and compare
the two source distributions. Inspect the handling of missing names and
conflicting labels in ml/datasets/data.py.

```sh
npm ci
node ml/datasets/export.mjs
python3.12 -m venv ml/.venv
ml/.venv/bin/python -m pip install -r ml/requirements.txt
ml/.venv/bin/python -c 'from ml.datasets.data import load; s,a=load(); print(len(s),a)'
ml/.venv/bin/python -m pytest ml/tests/test_data.py
```

## 2. Train, calibrate and evaluate

**Question. How good is the model on a new merchant?**

I measured 67.68% accuracy and 0.693 macro F1 on 263 synthetic names using
five-fold stratified group cross-validation. Each name is tested once. I also
grouped related Amazon, Jio, metro, salary and payroll names. The rule table
does not contribute predictions to that score. The most common category alone
covers 11.03%. Descriptive examples are over-represented, and the sample is
small. This is an internal evaluation, not a production accuracy claim.

**Question. Why is the random split so much higher?**

The stratified 80/20 split of all 3,527 rows scored 97.73% accuracy on 706
rows, but 37 names appeared on both sides. The row split also weights common
merchants more heavily and has a different training size. The gap illustrates
why the protocols answer different questions. It cannot be attributed entirely
to leakage.

**Question. Why use TF-IDF with a linear SVM?**

Word unigrams and bigrams retain phrases like "medical store". Character
3–5 grams inside word boundaries add partial matches for spelling variants.
The two sparse vocabularies are capped at 5,000 features each. Class weighting
adjusts the loss for unequal supports. Macro F1 averages the per-category F1
scores equally. Read the matrix with true labels on rows and predictions on
columns, using the labels array in ml/evaluation/report.json.

**Question. Can a LinearSVC return a probability?**

Its decision function gives margins. Three-fold sigmoid calibration uses
out-of-fold margins to estimate probabilities, with feature extraction inside
the pipeline. The outer evaluation folds stay separate. A probability estimate
is uncertain with this little data. The 0.70 threshold was set in advance.
Of 188 held-out names missing the rules, 72 reached it and 70 of those were
correct. That is 38.30% coverage and 97.22% conditional accuracy on those
72 suggestions. The other 116 require review. Neither number measures Gemini.

**Study exercise.** Compare the confusion matrix for Shopping and Others.
After scoring, the serving estimator is refit on all 263 names. Never load
a joblib file supplied by a user, since deserialization can execute code.

```sh
ml/.venv/bin/python -m ml.training.train
ml/.venv/bin/python -m pytest ml/tests/test_model.py
```

## 3. Serve suggestions and handle uncertainty

**Question. Why combine rules and a classifier?**

A precise lookup handles known opaque brands such as Swiggy. Exact matching
also distinguishes Amazon from Amazon Prime. A previously unseen merchant like
Ganesh Pharmacy can benefit from word and character features. The service returns
a review decision below the threshold, including when the input is unusable.
Rule matches have no fabricated probability. Recurrence is an indicator based on
descriptor text, not a prediction of the next debit.

**Question. How do you handle third-party availability and privacy?**

The service binds to loopback and runs locally by default. An optional explicit
request for a low-confidence result can send a short normalized name to Gemini.
It can still be sensitive, so the UI must disclose this. The service rejects
payment descriptors, addresses with @ and numeric identifiers for this path.
It checks the configured model in Google's catalog before generation, constrains
JSON output to the allowed categories and falls back to review on error. The
bounded cache is in memory and partitioned by a hash of the account ID. Restart
clears it. It is separate from the future financial Q&A cache.

**Question. What did you verify?**

Local HTTP requests exercised rules, the trained model and abstention. Mocked
provider tests verify opt-in, tenant separation, field minimization and missing
models. They do not establish real Gemini performance, availability or cost.
Keep provider credentials out of the browser. Before hosting this service
separately, add service authentication, quotas and a retention policy.

**Study exercise.** Start the API in one terminal, then try Swiggy, Ganesh
Pharmacy and Zyqx in the other. Compare source, category and confidence.

```sh
ml/.venv/bin/python -m uvicorn ml.api.main:app --host 127.0.0.1 --port 8010 --no-access-log
curl -fsS http://127.0.0.1:8010/health
curl -fsS http://127.0.0.1:8010/predict -H 'Content-Type: application/json' -d '{"description":"Ganesh Pharmacy"}'
ml/.venv/bin/python -m pytest ml/tests/test_api.py
```

## 4. Integrate the editor and preserve user control

**Question. How does an end-to-end prediction work?**

Select Suggest category in the editor. For this user, a consistent manual
category for the same merchant and transaction direction takes precedence.
The lookup ignores the row being edited and automatically suggested entries.
Otherwise an authenticated Next.js POST sends the merchant to the loopback
FastAPI service. The UI maps the returned label to a database category by
name, displays the source, and waits for explicit acceptance. A timeout or
a missing model leaves the manual controls available.

**Question. What happens if a suggestion is wrong?**

Choose another category and save. An accepted suggestion sets the existing
ai_categorised flag. A manual selection clears it. Consistent manual entries
are reusable immediately. Conflicting labels lead back to classification.
This is history-based personalization, not online retraining. The flag records
UI input, not verified ground truth. The seed can include manual-looking
records too. No account data is added to the training corpus. A future importer
should track provenance and ask permission before reusing private corrections.

**Question. How did you test this without a production account?**

Playwright starts the actual Python estimator and Next.js against a loopback
Supabase fixture. It checks anonymous rejection, uncertain cases, explicit
acceptance, manual override, feedback on the next entry and manual mode during
a simulated outage. PGlite separately exercises actual SQL policies. Neither
test replaces a signed-in smoke check in a hosted project.

**Study exercise.** Follow one interaction from components/TransactionEditor.tsx
through app/api/categorise/route.ts to ml/api/main.py and back. Run
`npm test` and `npm run test:e2e` after following CONTRIBUTING.md.

## 5. Challenge the feature design and the threshold

**Question. How do you know character features helped?**

I held the five outer folds, calibration method, classifier and labels constant.
Word TF-IDF alone reached 62.36% accuracy and 0.666 macro F1. Adding character
n-grams reached 67.68% and 0.693. That is 14 additional correct predictions
out of 263 on this dataset. More data and repeated evaluations would be needed
to establish how well the gain generalizes.

**Question. Are the scores reliable enough for automatic bookkeeping?**

No. On rule misses, I used five equal-width confidence bins. Within each bin I
compared mean top-class score to observed correctness, then averaged the absolute
gaps weighted by bin size. This expected calibration error was 0.208. For the
108 cases in the 0.60–0.80 bin, the mean score was 0.713 and accuracy was
0.972. The app displays a score and requires user acceptance. It does not promise
that a 0.71 score means a 71% chance of correctness on a real account.

| Minimum score | Suggestions out of 188 | Correct | Sent for review |
|---|---:|---:|---:|
| 0.50 | 134 | 126 | 54 |
| 0.60 | 112 | 108 | 76 |
| 0.70 | 72 | 70 | 116 |
| 0.80 | 4 | 3 | 184 |
| 0.90 | 0 | 0 | 188 |

The last row has undefined conditional accuracy. A stricter threshold need
not give higher observed accuracy in a sample of four. These are diagnostics
on the same folds. Choosing another threshold after reading this table would
require fresh validation before claiming an improvement.

**Question. Which mistakes did you investigate?**

At 0.70, Local Broadband was predicted as Food & Dining. A generic token like
"local" can occur in unrelated categories. To establish the cause I would
inspect the fitted fold's feature contributions. GPay Transfer was predicted
as Transfers while the original SQL marks it Others. I kept the label unchanged
and counted it as an error. A reviewer should first decide how to handle
person-to-person transfers. The 263 samples are merchant labels. The separate
descriptor tests check parsing, including short DEMO identifiers and issuer
suffixes, without counting those checks as ML accuracy.

![Counts for all 12 categories](../ml/evaluation/confusion.svg)

**Study exercise.** Run `python -m ml.training.train` inside the activated
environment. Compare words_only and grouped in ml/evaluation/report.json. Use
the confusion matrix to calculate precision for a column and recall for a row.

## 6. Validate the provider contract

**Question. What if a provider retires the configured Flash model?**

Use `python -m ml.api.models` to list the account's Flash models that expose
generateContent. The command follows pagination and sends the key in a header.
A human selects an appropriate text model in the deployment environment.
Before the first generation the service checks its metadata. A successful
catalog request alone does not guarantee JSON schema support or available
quota. Unavailable models, empty candidates, invalid JSON and unrecognized
categories return control to the user. The app never guesses a replacement
model that might have a different price or data policy.

**Study exercise.** In ml/tests/test_api.py, read the fake two-page catalog and
the three malformed responses. Run `python -m pytest ml/tests/test_api.py`.
Explain the difference between an HTTP success, valid model output, and a
financially correct prediction.

## 7. Reproduce the results and explain the limits

Find each commit with `git log --reverse --oneline --grep='phase 3\.'`.
Use `git show <hash>` to read the change alongside its notebook section.

Follow the [README](../README.md) to install dependencies, export counts and
train from scratch. Check `git diff -- ml/datasets ml/evaluation` before
interpreting any change in the scores. Run the Python tests, then
`npm run typecheck`, `npm test`, `npm run test:e2e` and `npm run build`.
The browser tests use a real local classifier with simulated Supabase.
Provider tests simulate Google responses. Live credentials and production
traffic require separate validation.

**How would you explain the result in an interview?**

I found that 37 merchant names appeared on both sides of a random row split.
Repeated names made 97.73% accuracy a poor estimate for new merchants.
I held out entire merchants and evaluated 263 distinct names. Adding character
features to words raised accuracy from 62.36% to 67.68%. I also measured how
often the model could help after rules missed. At the chosen threshold it
suggested a category for 72 of 188 names, with 70 correct. The other 116
needed review. These are development results on synthetic and curated data.

**What would you test next?**

Freeze the rules, features and threshold before evaluating a separate,
consented and de-identified dataset. Track performance on new merchants,
review frequency and mistakes by category. Measure provider calls and costs
separately before claiming savings.

## 8. Verify the live Gemini fallback

**What does a successful API call establish?**

We checked the authenticated model catalog and selected
`gemini-3.1-flash-lite` for a live test through FastAPI's in-process HTTP
transport. Only synthetic data was used. The first request for **Blue Orchid
Pizzeria** returned `review` with a local score of 0.535 and offered the
fallback. A second request with explicit consent returned **Food & Dining**
from Gemini. The provider reported 19 prompt tokens and 13 candidate tokens.
Repeating that request in the same scope produced one cache hit and no
additional generation. The cache belongs to the Python process and resets
on restart.

This checks provider access, structured output and cache reuse for one case.
It cannot establish typical token use, accuracy, or savings across a ledger.
The live test exercised the Python endpoint. Browser tests run with the
provider disabled and use simulated Supabase authentication.

**How do you reproduce it?**

Check the catalog again as described in the [README](../README.md).
With the key available to Python and the model still listed, run
`export GEMINI_MODEL=gemini-3.1-flash-lite` in Bash or
`$env:GEMINI_MODEL = 'gemini-3.1-flash-lite'` in PowerShell before starting
Uvicorn. The model setting lasts for that shell session. Test the local
decision first using the command in section 3 with the synthetic name above.
To explicitly authorize one external generation, use the following in Bash.
This can consume provider quota.

```sh
curl -fsS http://127.0.0.1:8010/predict -H 'Content-Type: application/json' \
  -d '{"description":"Blue Orchid Pizzeria","allow_gemini":true,"scope":"synthetic-test"}'
```

The endpoint returns the category and source. To verify cache reuse in a
test, check `gemini.generate.cache_info()` in the same process or count
mocked POST calls as in `test_optional_fallback`. Identical answers alone
do not demonstrate a cache hit.
