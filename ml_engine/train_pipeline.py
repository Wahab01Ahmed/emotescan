import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier, VotingClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    log_loss,
    precision_score,
    recall_score,
    top_k_accuracy_score,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import StandardScaler

from ml_engine.features import CORE_EMOTIONS, FEATURE_NAMES, LexiconVectorizer, negation_preprocess

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
LABELS = list(CORE_EMOTIONS)
MODEL_VERSION = "hybrid-ml-v2"


def compute_ece(y_true_idx, proba, n_bins=10):
    conf = np.max(proba, axis=1)
    pred = np.argmax(proba, axis=1)
    acc = (pred == y_true_idx).astype(float)
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    n = len(y_true_idx)
    for lo, hi in zip(bins[:-1], bins[1:]):
        mask = (conf > lo) & (conf <= hi)
        if np.any(mask):
            ece += (np.sum(mask) / n) * abs(float(np.mean(acc[mask])) - float(np.mean(conf[mask])))
    return round(float(ece), 4)


def evaluate_model(name, model, X_eval, y_eval, label_list):
    t0 = time.perf_counter()
    preds = model.predict(X_eval)
    proba = model.predict_proba(X_eval)
    infer_ms = ((time.perf_counter() - t0) * 1000.0) / max(1, len(X_eval))

    label_to_idx = {lbl: i for i, lbl in enumerate(label_list)}
    y_idx = np.array([label_to_idx[y] for y in y_eval])
    model_classes = list(model.classes_)

    aligned = np.zeros((len(X_eval), len(label_list)), dtype=float)
    for src_i, cls_lbl in enumerate(model_classes):
        if cls_lbl in label_to_idx:
            aligned[:, label_to_idx[cls_lbl]] = proba[:, src_i]

    row_sums = aligned.sum(axis=1, keepdims=True)
    aligned = np.where(row_sums > 0, aligned / row_sums, 1.0 / len(label_list))

    report_dict = classification_report(
        y_eval, preds, labels=label_list, output_dict=True, zero_division=0
    )
    per_class = {
        lbl: {
            "precision": round(report_dict[lbl]["precision"], 4),
            "recall": round(report_dict[lbl]["recall"], 4),
            "f1": round(report_dict[lbl]["f1-score"], 4),
            "support": int(report_dict[lbl]["support"]),
        }
        for lbl in label_list
    }

    return {
        "model_name": name,
        "accuracy": round(float(accuracy_score(y_eval, preds)), 4),
        "macro_precision": round(float(precision_score(y_eval, preds, average="macro", zero_division=0)), 4),
        "macro_recall": round(float(recall_score(y_eval, preds, average="macro", zero_division=0)), 4),
        "macro_f1": round(float(f1_score(y_eval, preds, average="macro", zero_division=0)), 4),
        "weighted_f1": round(float(f1_score(y_eval, preds, average="weighted", zero_division=0)), 4),
        "top2_accuracy": round(float(top_k_accuracy_score(y_idx, aligned, k=2, labels=list(range(len(label_list))))), 4),
        "log_loss": round(float(log_loss(y_idx, aligned, labels=list(range(len(label_list))))), 4),
        "ece": compute_ece(y_idx, aligned),
        "avg_ms_per_sample": round(float(infer_ms), 4),
        "confusion_matrix": confusion_matrix(y_eval, preds, labels=label_list).tolist(),
        "per_class": per_class,
    }


def make_text_features():
    return FeatureUnion([
        (
            "word",
            TfidfVectorizer(
                preprocessor=negation_preprocess,
                token_pattern=r"[a-z_']+",
                ngram_range=(1, 2),
                min_df=2,
                sublinear_tf=True,
                max_features=12000,
            ),
        ),
        ("lexicon", LexiconVectorizer()),
    ])


def split_70_15_15(X, y, seed=42):
    X_train, X_temp, y_train, y_temp = train_test_split(
        X, y, test_size=0.30, stratify=y, random_state=seed
    )
    X_val, X_test, y_val, y_test = train_test_split(
        X_temp, y_temp, test_size=0.50, stratify=y_temp, random_state=seed
    )
    return X_train, X_val, X_test, y_train, y_val, y_test


def train_structured(csv_path: Path):
    df = pd.read_csv(csv_path)
    X = df[FEATURE_NAMES].to_numpy(dtype=float)
    y = df["label"].astype(str).to_numpy()
    X_tr, X_val, X_te, y_tr, y_val, y_te = split_70_15_15(X, y)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    lr_grid = GridSearchCV(
        Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=1500, random_state=42))]),
        {"clf__alpha": [0.1, 0.33, 1.0, 3.33]},
        scoring="f1_macro",
        cv=cv,
        n_jobs=-1,
    )
    lr_grid.fit(X_tr, y_tr)

    rf_grid = GridSearchCV(
        RandomForestClassifier(random_state=42, n_jobs=-1),
        {"n_estimators": [120, 200], "max_depth": [8, 14]},
        scoring="f1_macro",
        cv=3,
        n_jobs=-1,
    )
    rf_grid.fit(X_tr, y_tr)

    et_model = ExtraTreesClassifier(n_estimators=200, max_depth=16, min_samples_leaf=3, random_state=42, n_jobs=-1)
    et_model.fit(X_tr, y_tr)

    mlp_model = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", MLPClassifier(hidden_layer_sizes=(64, 32), early_stopping=True, max_iter=400, random_state=42)),
    ])
    mlp_model.fit(X_tr, y_tr)

    base_models = {
        "logistic_regression": lr_grid.best_estimator_,
        "random_forest": rf_grid.best_estimator_,
        "extra_trees": et_model,
        "mlp_neural_net": mlp_model,
    }

    val_scores = {
        name: evaluate_model(name, mdl, X_val, y_val, LABELS)["macro_f1"]
        for name, mdl in base_models.items()
    }
    top3 = sorted(val_scores.items(), key=lambda kv: kv[1], reverse=True)[:3]
    ensemble = VotingClassifier(
        estimators=[(name, base_models[name]) for name, _ in top3],
        voting="soft",
    )
    ensemble.fit(X_tr, y_tr)
    all_models = {**base_models, "soft_voting_ensemble": ensemble}

    # Select winner strictly on Validation Macro-F1 (zero test leakage)
    val_summary = {name: evaluate_model(name, mdl, X_val, y_val, LABELS) for name, mdl in all_models.items()}
    best_name = max(
        val_summary,
        key=lambda n: val_summary[n]["macro_f1"] - 0.25 * val_summary[n]["log_loss"],
    )

    test_benchmarks = []
    for name, mdl in all_models.items():
        metrics = evaluate_model(name, mdl, X_te, y_te, LABELS)
        metrics["val_macro_f1"] = val_summary[name]["macro_f1"]
        metrics["val_log_loss"] = val_summary[name]["log_loss"]
        if name == "logistic_regression":
            metrics["best_params"] = lr_grid.best_params_
        elif name == "random_forest":
            metrics["best_params"] = rf_grid.best_params_
        elif name == "soft_voting_ensemble":
            metrics["best_params"] = {"members": [n for n, _ in top3]}
        test_benchmarks.append(metrics)

    test_benchmarks.sort(key=lambda m: m["macro_f1"], reverse=True)
    return {
        "best_name": best_name,
        "best_model": all_models[best_name],
        "split_sizes": {"train": len(X_tr), "val": len(X_val), "test": len(X_te)},
        "benchmarks": test_benchmarks,
    }


def train_text(csv_path: Path):
    df = pd.read_csv(csv_path)
    if "split" in df.columns and {"train", "val", "test"}.issubset(set(df["split"])):
        tr_df, val_df, te_df = df[df["split"] == "train"], df[df["split"] == "val"], df[df["split"] == "test"]
        X_tr, y_tr = tr_df["text"].astype(str).to_numpy(), tr_df["label"].astype(str).to_numpy()
        X_val, y_val = val_df["text"].astype(str).to_numpy(), val_df["label"].astype(str).to_numpy()
        X_te, y_te = te_df["text"].astype(str).to_numpy(), te_df["label"].astype(str).to_numpy()
    else:
        X = df["text"].astype(str).to_numpy()
        y = df["label"].astype(str).to_numpy()
        X_tr, X_val, X_te, y_tr, y_val, y_te = split_70_15_15(X, y)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    candidates = {
        "tfidf_logreg": Pipeline([
            ("features", make_text_features()),
            ("clf", LogisticRegression(alpha=1.0, max_iter=1500, class_weight="balanced", random_state=42)),
        ]),
        "tfidf_complement_nb": Pipeline([
            ("features", make_text_features()),
            ("clf", ComplementNB(alpha=1.0)),
        ]),
        "tfidf_sgd_logloss": Pipeline([
            ("features", make_text_features()),
            ("clf", SGDClassifier(loss="log_loss", alpha=1e-3, max_iter=1000, random_state=42)),
        ]),
    }

    val_summary = {}
    cv_summary = {}
    for name, pipe in candidates.items():
        cv_f1 = cross_val_score(pipe, X_tr, y_tr, scoring="f1_macro", cv=cv, n_jobs=-1)
        cv_summary[name] = round(float(cv_f1.mean()), 4)
        pipe.fit(X_tr, y_tr)
        val_summary[name] = evaluate_model(name, pipe, X_val, y_val, LABELS)

    best_name = max(
        val_summary,
        key=lambda n: val_summary[n]["macro_f1"] - 0.25 * val_summary[n]["log_loss"],
    )

    test_benchmarks = []
    for name, pipe in candidates.items():
        metrics = evaluate_model(name, pipe, X_te, y_te, LABELS)
        metrics["val_macro_f1"] = val_summary[name]["macro_f1"]
        metrics["val_log_loss"] = val_summary[name]["log_loss"]
        metrics["cv5_macro_f1"] = cv_summary[name]
        test_benchmarks.append(metrics)

    test_benchmarks.sort(key=lambda m: m["macro_f1"], reverse=True)
    return {
        "best_name": best_name,
        "best_model": candidates[best_name],
        "split_sizes": {"train": len(X_tr), "val": len(X_val), "test": len(X_te)},
        "benchmarks": test_benchmarks,
    }


def main():
    parser = argparse.ArgumentParser(description="Train EmoteScan hybrid offline ML models.")
    parser.add_argument("--structured-csv", default=str(DATA_DIR / "structured_responses.csv"))
    parser.add_argument("--text-csv", default=str(DATA_DIR / "text_reflections.csv"))
    args = parser.parse_args()

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    started = time.perf_counter()

    print("\n[1/2] Training structured emotion classifiers (70/15/15 stratified)...")
    struct_res = train_structured(Path(args.structured_csv))

    print("[2/2] Training negation-aware TF-IDF text emotion classifiers (70/15/15 stratified)...")
    text_res = train_text(Path(args.text_csv))

    struct_path = ARTIFACTS_DIR / "structured_model.joblib"
    text_path = ARTIFACTS_DIR / "text_model.joblib"
    joblib.dump(struct_res["best_model"], struct_path, compress=3)
    joblib.dump(text_res["best_model"], text_path, compress=3)

    # Sanity check reload + negation regression suite
    loaded_text = joblib.load(text_path)
    scenarios_path = DATA_DIR / "eval_scenarios.json"
    scenario_results = []
    if scenarios_path.exists():
        for sc in json.loads(scenarios_path.read_text(encoding="utf-8")):
            proba = loaded_text.predict_proba([sc["text"]])[0]
            classes = list(loaded_text.classes_)
            top_idx = int(np.argmax(proba))
            pred = classes[top_idx]
            scenario_results.append({
                "name": sc["name"],
                "text": sc["text"],
                "predicted": pred,
                "confidence": round(float(proba[top_idx]), 4),
                "expected_any": sc["expected_any"],
                "passed": pred in sc["expected_any"],
            })

    best_struct_metrics = next(m for m in struct_res["benchmarks"] if m["model_name"] == struct_res["best_name"])
    best_text_metrics = next(m for m in text_res["benchmarks"] if m["model_name"] == text_res["best_name"])

    registry = {
        "model_version": MODEL_VERSION,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "labels": LABELS,
        "feature_names": FEATURE_NAMES,
        "structured_model_file": struct_path.name,
        "structured_model_name": struct_res["best_name"],
        "text_model_file": text_path.name,
        "text_model_name": text_res["best_name"],
        "fusion_weights": {"structured": 0.65, "text": 0.35},
        "confidence_cutoff": 0.35,
        "margin_cutoff": 0.05,
        "total_training_seconds": round(time.perf_counter() - started, 2),
    }

    report = {
        "registry": registry,
        "structured": {
            "split_sizes": struct_res["split_sizes"],
            "winner": best_struct_metrics,
            "benchmarks": struct_res["benchmarks"],
        },
        "text": {
            "split_sizes": text_res["split_sizes"],
            "winner": best_text_metrics,
            "benchmarks": text_res["benchmarks"],
        },
        "negation_sanity_checks": scenario_results,
    }

    (ARTIFACTS_DIR / "model_registry.json").write_text(json.dumps(registry, indent=2), encoding="utf-8")
    (ARTIFACTS_DIR / "benchmark_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    print("\n=== STRUCTURED MODELS (Held-Out Test Set) ===")
    for m in struct_res["benchmarks"]:
        star = " *WINNER*" if m["model_name"] == struct_res["best_name"] else ""
        print(f"  {m['model_name']:22s} | Acc={m['accuracy']:.4f} | MacroF1={m['macro_f1']:.4f} | ValF1={m['val_macro_f1']:.4f} | LogLoss={m['log_loss']:.4f} | ECE={m['ece']:.4f}{star}")

    print("\n=== TEXT MODELS (Held-Out Test Set) ===")
    for m in text_res["benchmarks"]:
        star = " *WINNER*" if m["model_name"] == text_res["best_name"] else ""
        print(f"  {m['model_name']:22s} | Acc={m['accuracy']:.4f} | MacroF1={m['macro_f1']:.4f} | CV5={m['cv5_macro_f1']:.4f} | LogLoss={m['log_loss']:.4f} | ECE={m['ece']:.4f}{star}")

    passed = sum(1 for s in scenario_results if s["passed"])
    print(f"\nNegation & Regression Checks: {passed}/{len(scenario_results)} passed")
    for s in scenario_results:
        flag = "PASS" if s["passed"] else "FAIL"
        print(f"  [{flag}] {s['name']:20s} -> {s['predicted']} ({s['confidence']*100:.1f}%)")

    print(f"\nArtifacts saved to {ARTIFACTS_DIR} in {registry['total_training_seconds']}s.")


if __name__ == "__main__":
    main()
