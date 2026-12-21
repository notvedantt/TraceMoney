import json
from collections import Counter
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
            label = record["category"]
            if not name or label not in LABELS or samples.setdefault(name, label) != label:
                raise ValueError(f"Missing or conflicting label for {name!r}")
            counts[label] += record["frequency"]
            names.add(name)
        audit[source] = dict(rows=counts.total(), merchants=len(names), labels=counts)
    return samples, audit
