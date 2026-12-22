from pathlib import Path

import joblib
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from ml.classifiers.rules import lookup
from ml.preprocessing.merchant import parse

ARTIFACT = Path(__file__).resolve().parents[1] / "model" / "classifier.joblib"
THRESHOLD = 0.70


def train(names, labels, *, words_only=False):
    words = TfidfVectorizer(ngram_range=(1, 2), max_features=5000, sublinear_tf=True)
    features = words if words_only else FeatureUnion([
        ("words", words),
        ("characters", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=16000)),
    ])
    base = Pipeline([("tfidf", features), ("svc", LinearSVC(C=1, class_weight="balanced", random_state=42))])
    # Keep the vectorizers inside the folds used to learn sigmoid calibration.
    model = CalibratedClassifierCV(base, method="sigmoid", cv=3, ensemble=False)
    return model.fit(names, labels)


def save(model):
    ARTIFACT.parent.mkdir(exist_ok=True)
    temporary = ARTIFACT.with_suffix(".tmp")
    joblib.dump(model, temporary, compress=3)
    temporary.replace(ARTIFACT)


def predict(model, text):
    desc = parse(text)
    label = lookup(desc)
    result = dict(category=label, source="rule" if label else "review", confidence=None,
                  recurring=desc.recurring, salary=desc.salary)
    if label or not desc.merchant:
        return result
    probabilities = model.predict_proba([desc.features])[0]
    best = probabilities.argmax()
    score = float(probabilities[best])
    result["confidence"] = score
    if score >= THRESHOLD:
        result.update(category=str(model.classes_[best]), source="model")
    return result
