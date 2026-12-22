import json

import joblib
import pytest

from ml.classifiers.model import ARTIFACT, THRESHOLD, predict
from ml.classifiers.rules import RULES
from ml.datasets.data import LABELS
from ml.training.train import REPORT


@pytest.fixture(scope="module")
def model():
    return joblib.load(ARTIFACT)


def test_rules_precede_model():
    assert set(RULES.values()) == set(LABELS)
    result = predict(None, "ACH/AMAZONPRIME*MONTHLY")
    assert result["source"] == "rule" and result["category"] == "Subscriptions"
    assert result["recurring"] and result["confidence"] is None
    assert predict(None, "UPI/AMAZON*123456")["category"] == "Shopping"
    assert predict(None, "UPI/9876543210@okaxis")["source"] == "review"


def test_persisted_estimator(model):
    assert set(model.classes_) == set(LABELS)
    result = predict(model, "Ganesh Pharmacy")
    assert result["source"] == "model" and result["category"] == "Health"
    assert THRESHOLD <= result["confidence"] <= 1
    assert predict(model, "Zyqx")["category"] is None


def test_evaluation_accounting():
    report = json.loads(REPORT.read_text())
    scores = report["grouped"]
    assert scores["shared_names_per_split"] == [0] * 5
    assert sum(map(sum, scores["confusion_matrix"])) == scores["rows"] == 342
    assert scores["accepted"] + scores["review"] == scores["rule_misses"]
    assert report["random_rows"]["shared_names_per_split"][0] > 0


def test_operating_points():
    report = json.loads(REPORT.read_text())
    full = report["grouped"]
    assert report["words_only"]["shared_names_per_split"] == [0] * 5
    assert sum(r["rows"] for r in full["reliability"]) == full["rule_misses"]
    assert 0 <= full["top_label_ece"] <= 1
    assert len(full["accepted_errors"]) == full["accepted"] - full["accepted_correct"]
    chosen = next(p for p in full["operating_points"] if p["threshold"] == THRESHOLD)
    assert chosen["accepted"] == full["accepted"]
    assert chosen["correct"] == full["accepted_correct"]
