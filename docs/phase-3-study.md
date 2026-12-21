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
