# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = [
#   "joblib==1.5.3", "matplotlib==3.10.8", "numpy==2.3.5", "pandas==2.2.3",
#   "scikit-learn==1.8.0", "scipy==1.17.0", "threadpoolctl==3.6.0",
# ]
# ///
"""Run the portfolio experiment with: uv run --script mining-baseline.py

To compare with the GitHub implementation, run this from the Data-Mining root:
    uv run --script mining-baseline.py Practicum/Final-Project/mega-data-mining-suite.py

The second form loads the suite's generator, data split and logistic-regression
pipeline. Both forms use the five folds of the project's --quick benchmark.
The full-data PCA projection is a separate visualization check.
"""

import argparse
import hashlib
import json
import runpy
import sys
from contextlib import chdir
from importlib.metadata import version
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import pandas as pd
from sklearn.datasets import make_classification
from sklearn.decomposition import PCA
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

SEED = 42
METRICS = ("accuracy", "precision", "recall", "f1", "roc_auc")
SOURCE_COMMIT = "c9efbc570870abae4cd8dc43b50666d7c55c8008"


def make_case():
    values, labels = make_classification(
        n_samples=30_000,
        n_features=45,
        n_informative=20,
        n_redundant=12,
        weights=[0.87, 0.13],
        class_sep=1.25,
        flip_y=0.02,
        random_state=SEED,
    )
    columns = [f"feature_{i}" for i in range(values.shape[1])]
    data = pd.DataFrame(values, columns=columns)
    data["target"] = labels

    rng = np.random.default_rng(SEED)
    for column in columns[:18]:
        rows = rng.choice(data.index, size=700, replace=False)
        data.loc[rows, column] = np.nan
    for column in columns[18:30]:
        rows = rng.choice(data.index, size=180, replace=False)
        data.loc[rows, column] *= rng.uniform(4, 9)

    duplicates = data.sample(500, random_state=SEED)
    return pd.concat([data, duplicates], ignore_index=True)


def classifier():
    return make_pipeline(
        SimpleImputer(strategy="median"),
        StandardScaler(),
        SelectKBest(f_classif, k=30),
        LogisticRegression(max_iter=2_000, class_weight="balanced"),
    )


def score_training_folds(model, features, labels):
    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    # Fitting the entire pipeline inside each fold keeps held-out rows out of
    # the imputer, scaler and feature selection as well as the classifier.
    scores = cross_validate(
        model,
        features,
        labels,
        cv=folds,
        scoring=METRICS,
        error_score="raise",
    )
    return {name: round(float(scores[f"test_{name}"].mean()), 5) for name in METRICS}


def main(source=None):
    if source is None:
        data, model = make_case(), classifier()
        distinct = data.drop_duplicates()
        features = distinct.drop(columns="target")
        labels = distinct["target"]
        train, test, y_train, _ = train_test_split(
            features,
            labels,
            test_size=0.2,
            stratify=labels,
            random_state=SEED,
        )
        provenance = {"reference_commit": SOURCE_COMMIT}
    else:
        source = source.resolve(strict=True)
        with (
            TemporaryDirectory(prefix="mining-baseline-") as directory,
            chdir(directory),
        ):
            suite = runpy.run_path(str(source), run_name="upstream_mining")
            data = suite["generate_dataset"]()
            features, _, train, test, y_train, _ = suite["prepare_data"](data)
            model = suite["build_models"]()["Logistic Regression"]
        provenance = {"source_sha256": hashlib.sha256(source.read_bytes()).hexdigest()}

    with threadpool_limits(limits=1):
        scores = score_training_folds(model, train, y_train)
        # This projection describes all rows. It is never a classifier input.
        projection = make_pipeline(
            SimpleImputer(strategy="median"),
            StandardScaler(),
            PCA(n_components=2, random_state=SEED),
        ).fit_transform(features)

    report = {
        **provenance,
        "python": sys.version.split()[0],
        "scikit_learn": version("scikit-learn"),
        "seed": SEED,
        "model": "Logistic Regression",
        "raw_rows": len(data),
        "duplicate_rows": len(data) - len(features),
        "features": features.shape[1],
        "training_rows": len(train),
        "held_out_rows": len(test),
        "pca_shape": list(projection.shape),
        "mean_training_fold_metrics": scores,
    }
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "source", nargs="?", type=Path, help="Local GitHub suite to load for comparison"
    )
    args = parser.parse_args()
    if args.source is not None and not args.source.is_file():
        parser.error(f"Cannot find {args.source}. Pass the path to the GitHub suite.")
    main(args.source)
