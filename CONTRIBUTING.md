# Working on TraceMoney

Start each change from current `origin/main` on a short-lived branch such as
`fix/dashboard-totals`, `feat/manual-entry` or `chore/ci`. Keep one feature or
fix per pull request. Use focused Conventional Commits such as
`fix(budgets): exclude future expenses`. Never push directly to main.

Use Node 24 and run `npm ci`, `npm run typecheck`, `npm test` and
`npm run build`. Open a pull request against main with a summary, tests,
screenshots for UI changes and database migration notes. Resolve review
comments and wait for Core checks before merging. Rebase and merge to
retain meaningful commits. Delete the branch once merged.

Keep statements, exported CSVs, login details and .env files outside Git.
Only use synthetic data in tests, screenshots, logs and benchmarks.

## Browser checks

Stop the development server first. Prepare the local classifier from the repository root
using Python 3.12 before running browser checks.

```sh
python3.12 -m venv ml/.venv
ml/.venv/bin/python -m pip install -r ml/requirements.txt
ml/.venv/bin/python -m ml.training.train
ml/.venv/bin/python -m pytest -q ml/tests
```

On Windows use `py -3.12` and `ml\.venv\Scripts\python.exe` respectively.
 Run `npx playwright install chromium` once,
then `npm run test:e2e`. To use an existing Chromium installation, set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path.

Playwright runs Next.js and a local Supabase simulation on ports 4088 and 4067.
It starts the trained FastAPI service on port 8011 with a simulated Gemini transport.
The browser checks cover consent, batch cancellation, category corrections and quota errors.
The editor test covers suggestions, manual corrections and service failure.
It checks email confirmation, sign-in, transaction changes, CSV export,
budget and analytics updates, sign-out and protected routes at three viewport
widths. It uses synthetic data. Separately verify authentication and permissions
against a development project before releasing.
