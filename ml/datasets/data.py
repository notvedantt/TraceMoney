import json
from collections import Counter, defaultdict
from pathlib import Path

from ml.preprocessing.merchant import parse

ROOT = Path(__file__).resolve().parent
SUPPLEMENT = json.loads((ROOT / "supplement.json").read_text())
LABELS = list(SUPPLEMENT)


def load():
    samples = {}
    audit = {}
    fixtures = json.loads((ROOT / "fixtures.json").read_text())
    fixtures["supplement.json"] = [
        dict(merchant=name, category=category, frequency=1)
        for category, names in SUPPLEMENT.items() for name in names
    ]
    for source, records in fixtures.items():
        counts = Counter()
        names = set()
        for record in records:
            name = parse(record["merchant"]).merchant
            # Retain the original mock SQL while upgrading its legacy salary label.
            label = "Income / Allowance" if name == "salary" else record["category"]
            if not name or label not in LABELS or samples.setdefault(name, label) != label:
                raise ValueError(f"Missing or conflicting label for {name!r}")
            counts[label] += record["frequency"]
            names.add(name)
        audit[source] = dict(rows=counts.total(), merchants=len(names), labels=counts)
    # Treat references and different spellings of the same parsed merchant as
    # one group even when payment rails yield distinct model inputs.
    source = "india/descriptions.json"
    public = json.loads((ROOT / source).read_text(encoding="utf-8"))
    records = [(parse(text), label) for text, label in public.items()]
    choices = defaultdict(set)
    for desc, label in records:
        if label not in LABELS:
            raise ValueError(f"Unknown category {label}")
        choices[desc.merchant].add(label)
    base = dict(samples)
    tally = Counter()
    for desc, label in records:
        if len(desc.merchant) < 3:
            tally["too_short"] += 1
        elif len(choices[desc.merchant]) != 1 or base.get(desc.merchant, label) != label:
            tally["conflicts"] += 1
        elif desc.features in samples:
            tally["duplicates"] += 1
        else:
            samples[desc.features] = label
            tally["added"] += 1
    audit[source] = dict(rows=len(records), **tally)
    return samples, audit
