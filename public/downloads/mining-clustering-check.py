# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = [
#   "joblib==1.5.3", "matplotlib==3.10.8", "numpy==2.3.5", "pandas==2.2.3",
#   "scikit-learn==1.8.0", "scipy==1.17.0", "threadpoolctl==3.6.0",
# ]
# ///
"""Check the cluster assignments exported by NikolaT24/Data-Mining.

Run from the Data-Mining repository root with the project requirements installed:
    python mining-clustering-check.py

Alternatively, pass the path to the checked-out project script:
    uv run --script mining-clustering-check.py Practicum/Final-Project/mega-data-mining-suite.py

This small fixture exercises the DBSCAN branch of run_clustering. It is separate
from the 30,000 observations used to evaluate the classifier. The project ranks
candidates by mean silhouette across all rows. Each DBSCAN noise point
contributes zero. The check counts these points separately from clusters.
"""

import argparse
import json
import runpy
from contextlib import chdir
from pathlib import Path
from tempfile import TemporaryDirectory

import matplotlib
import numpy as np
import pandas as pd
from sklearn.cluster import DBSCAN
from sklearn.datasets import make_blobs
from threadpoolctl import threadpool_limits

DEFAULT_SOURCE = Path("Practicum/Final-Project/mega-data-mining-suite.py")


def fixture():
    samples, _ = make_blobs(
        n_samples=100,
        n_features=16,
        centers=3,
        center_box=(-2, 2),
        cluster_std=0.5,
        random_state=0,
    )
    outlier = np.random.default_rng(0).uniform(-4, 4, (1, 16))
    return pd.DataFrame(np.vstack([samples, outlier]))


def check(source):
    source = source.resolve(strict=True)
    data = fixture()
    matplotlib.use("Agg")
    with (
        TemporaryDirectory(prefix="mining-clustering-") as directory,
        chdir(directory),
        threadpool_limits(limits=1),
    ):
        suite = runpy.run_path(str(source), run_name="upstream_mining")
        output = suite["OUTPUT_DIR"]
        output.mkdir(exist_ok=True)
        comparison, assignments = suite["run_clustering"](data)
        saved = pd.read_csv(output / "cluster_assignments.csv")["cluster"].to_numpy()
        best = comparison.loc[comparison["silhouette"].idxmax()]
        if best["algorithm"] != "DBSCAN" or best["eps"] != 3.5:
            raise AssertionError(f"Unexpected winner in the test fixture: {best.to_dict()}")
        points = suite["build_preprocessor"]("standard").fit_transform(data)
        radius = float(best["eps"])
        expected = DBSCAN(eps=radius, min_samples=10).fit_predict(points)
        control = DBSCAN(eps=2.5, min_samples=10).fit_predict(points)
        if np.array_equal(expected, control):
            raise AssertionError("The fixture no longer distinguishes the two radii.")
        np.testing.assert_array_equal(assignments["cluster"].to_numpy(), expected)
        np.testing.assert_array_equal(saved, expected)

    return {
        "selected_radius": radius,
        "saved_labels_verified": len(saved),
        "clusters": len(set(saved) - {-1}),
        "noise_points": int(np.count_nonzero(saved == -1)),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=DEFAULT_SOURCE)
    args = parser.parse_args()
    if not args.source.is_file():
        parser.error(f"Cannot find {args.source}. Run from the Data-Mining root or pass the suite path.")
    print(json.dumps(check(args.source), indent=2))
