"""Verify the published examples against the original records and a fresh run."""
import argparse
import json
from pathlib import Path

from corpus import DEFAULT_PATH, load_corpus


def verify(traces, awards, examples):
    catalog = {doc.ocid: doc for doc in awards}
    actual = {row["expected"]["ocid"]: row for row in traces}
    for case in examples:
        target = case["expected"]["ocid"]
        row = actual[target]
        if (catalog[target].split != "test" or case["title"] != row["title"]
                or case["review"] != row["review"]):
            raise ValueError(f"Query or review decision changed for {target}")
        for key in ("expected", "bm25", "reranked"):
            sample = case[key]
            doc = catalog[sample["ocid"]]
            if (sample["title"] != doc.title or sample["gbp"] != doc.amount
                    or row[key] != {"ocid": doc.ocid, "gbp": doc.amount, "notice": doc.url}):
                raise ValueError(f"Record mismatch for {target} at {key}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("traces", type=Path)
    parser.add_argument("--data", type=Path, default=DEFAULT_PATH)
    args = parser.parse_args()
    examples = json.loads(Path(__file__).with_name("examples.json").read_text(encoding="utf-8"))
    with args.traces.open(encoding="utf-8") as source:
        verify(map(json.loads, source), load_corpus(args.data), examples)
    print(f"Verified {len(examples)} public examples against test traces and source records.")
