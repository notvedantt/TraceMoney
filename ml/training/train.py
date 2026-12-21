"""Run from the repository root with python -m ml.training.train."""
import json
from collections import Counter
from pathlib import Path

import numpy as np
import sklearn
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedGroupKFold, train_test_split

from ml.classifiers.model import THRESHOLD, save, train
from ml.classifiers.rules import lookup
from ml.datasets.data import LABELS, ROOT, SUPPLEMENT, load
from ml.evaluation.chart import matrix_svg
from ml.preprocessing.merchant import parse

REPORT = Path(__file__).resolve().parents[1] / "evaluation" / "report.json"


def family(name):
    for brand in ("amazon", "jio", "metro", "salary", "payroll"):
        if brand in name.split():
            return brand
    return name


def evaluate(names, labels, splits, detailed=False, words_only=False):
    guessed = np.full(len(names), "", dtype=object)
    confidence = np.zeros(len(names))
    overlap = []
    for fit, test in splits:
        overlap.append(len(set(names[fit]) & set(names[test])))
        model = train(names[fit], labels[fit], words_only=words_only)
        scores = model.predict_proba(names[test])
        guessed[test] = model.classes_[scores.argmax(axis=1)]
        confidence[test] = scores.max(axis=1)
    selected = guessed != ""
    y, pred = labels[selected], guessed[selected]
    metrics = dict(rows=len(y), accuracy=accuracy_score(y, pred),
                   macro_f1=f1_score(y, pred, average="macro", zero_division=0),
                   shared_names_per_split=overlap)
    if detailed:
        assert selected.all() and not any(overlap)
        residual = np.array([not lookup(parse(name)) for name in names])
        accepted = residual & (confidence >= THRESHOLD)
        # Report only the subset that can reach the classifier in production.
        correct = y == pred
        reliability = []
        for index in range(5):
            mask = residual & (np.minimum((confidence * 5).astype(int), 4) == index)
            if mask.any():
                reliability.append(dict(lower=index / 5, rows=int(mask.sum()),
                                        confidence=float(confidence[mask].mean()),
                                        accuracy=float(correct[mask].mean())))
        metrics.update(
            reliability=reliability,
            top_label_ece=sum(row["rows"] * abs(row["accuracy"] - row["confidence"])
                              for row in reliability) / int(residual.sum()),
            operating_points=[dict(threshold=t, accepted=int((residual & (confidence >= t)).sum()),
                                   correct=int((residual & correct & (confidence >= t)).sum()))
                              for t in [0.5, 0.6, 0.7, 0.8, 0.9]],
            accepted_errors=[dict(merchant=str(n), expected=str(a), predicted=str(b))
                             for n, a, b in zip(names[accepted & ~correct], y[accepted & ~correct],
                                                pred[accepted & ~correct])],
            baseline_accuracy=max(Counter(y).values()) / len(y),
            per_class=classification_report(y, pred, labels=LABELS, output_dict=True, zero_division=0),
            confusion_matrix=confusion_matrix(y, pred, labels=LABELS).tolist(),
            rule_misses=int(residual.sum()),
            rule_miss_accuracy=accuracy_score(y[residual], pred[residual]),
            accepted=int(accepted.sum()),
            accepted_correct=int((accepted & (y == pred)).sum()),
            review=int((residual & ~accepted).sum()),
        )
    return metrics


def main():
    samples, audit = load()
    names = np.array(sorted(samples))
    labels = np.array([samples[name] for name in names])
    groups = [family(name) for name in names]
    folds = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
    splits = list(folds.split(names, labels, groups))
    for fit, test in splits:
        assert not set(np.array(groups)[fit]) & set(np.array(groups)[test])
    grouped = evaluate(names, labels, splits, detailed=True)

    words_only = evaluate(names, labels, splits, words_only=True)

    # Deliberately reproduce a leaky row split for comparison only.
    counts = Counter(parse(name).merchant for group in SUPPLEMENT.values() for name in group)
    for records in json.loads((ROOT / "fixtures.json").read_text()).values():
        for row in records:
            counts[parse(row["merchant"]).merchant] += row["frequency"]
    assert counts.total() == sum(source["rows"] for source in audit.values())
    repeated = np.array(list(counts.elements()))
    targets = np.array([samples[name] for name in repeated])
    split = train_test_split(np.arange(len(repeated)), test_size=0.2, random_state=42, stratify=targets)
    random_rows = evaluate(repeated, targets, [split])

    report = dict(sklearn=sklearn.__version__, seed=42, threshold=THRESHOLD, labels=LABELS,
                  sources=audit, unique_class_counts=Counter(labels),
                  grouped=grouped, words_only=words_only, random_rows=random_rows)
    REPORT.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    REPORT.with_name("confusion.svg").write_text(matrix_svg(report), encoding="utf-8")
    save(train(names, labels))
    for key in ("random_rows", "words_only", "grouped"):
        print(key, {k: v for k, v in report[key].items() if k in {"rows", "accuracy", "macro_f1", "accepted", "accepted_correct", "review"}})


if __name__ == "__main__":
    main()
