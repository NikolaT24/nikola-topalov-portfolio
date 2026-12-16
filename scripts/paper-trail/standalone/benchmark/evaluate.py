"""Rebuild the public results, or look up a UK tender using its title."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from threadpoolctl import threadpool_limits

from corpus import DEFAULT_PATH, download, load_corpus
from retrieval import Index, choose_margin, citation, fit, ranked


def correct_at_one(docs, awards):
    return np.array([citation(awards, row[0]) == citation(awards, i)
                     for i, row in enumerate(docs)])


def metrics(docs, correct, test):
    matches = docs[test] == np.flatnonzero(test)[:, None]
    return {"exact": int(correct[test].sum()), "top1": round(correct[test].mean(), 6),
            "top5": round(matches[:, :5].any(axis=1).mean(), 6),
            "top20": round(matches.any(axis=1).mean(), 6)}


def compare(before, after):
    delta = after.astype(int) - before.astype(int)
    rng = np.random.default_rng(42)
    draws = np.concatenate([rng.choice(delta, (100, len(delta))).mean(axis=1)
                            for _ in range(20)])
    return {"gained": int((delta > 0).sum()), "lost": int((delta < 0).sum()),
            "delta": round(delta.mean(), 6),
            "paired_bootstrap_95": np.quantile(draws, [.025, .975]).round(6).tolist()}


def review(correct, keep):
    return {"accepted": int(keep.sum()), "exact": int(correct[keep].sum()),
            "precision": round(correct[keep].mean(), 6) if keep.any() else None}


def evaluate(awards, query=None, traces=None):
    split = np.array([a.split for a in awards])
    train, val, test = [split == s for s in ('train', 'validation', 'test')]
    if not all(s.any() for s in (train, val, test)):
        raise ValueError("Train, validation and test must all be nonempty.")
    n = len(awards)
    index = Index([a.description for a in awards])
    rows = index.shortlist([a.title for a in awards])
    model = fit(rows, train)
    lexical, _ = ranked(rows, rows.features[:, 0], n)
    learned, scores = ranked(rows, model.predict_proba(rows.features)[:, 1], n)
    baseline = correct_at_one(lexical, awards)
    correct = correct_at_one(learned, awards)
    margin = scores[:, 0] - scores[:, 1]
    eligible = learned[:, 0] >= 0
    threshold = choose_margin(margin, correct, val & eligible)
    keep = eligible & (margin >= threshold) if threshold is not None else np.zeros(n, bool)
    if query is not None:
        hits = index.shortlist([query])
        result = {"query": query, "review": True, "candidates": []}
        if len(hits.query):
            docs, values = ranked(hits, model.predict_proba(hits.features)[:, 1], 1)
            result["review"] = threshold is None or bool(values[0, 0] - values[0, 1] < threshold)
            result["candidates"] = [citation(awards, d) for d in docs[0, :3] if d >= 0]
        return result
    if traces:
        with traces.open('w', encoding='utf-8') as stream:
            for i in np.flatnonzero(test):
                trace = {"title": awards[i].title, "expected": citation(awards, i),
                         "bm25": citation(awards, lexical[i, 0]),
                         "reranked": citation(awards, learned[i, 0]),
                         "review": not keep[i]}
                stream.write(json.dumps(trace, ensure_ascii=False) + "\n")
    return {
        "descriptions": n, "train": int(train.sum()), "validation": int(val.sum()),
        "test": int(test.sum()), "bm25": metrics(lexical, baseline, test),
        "reranked": metrics(learned, correct, test),
        "difference": compare(baseline[test], correct[test]),
        "triage": {"margin": threshold, "validation": review(correct, val & keep),
                   "test": review(correct, test & keep), "sent_to_review": int((test & ~keep).sum())},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=DEFAULT_PATH)
    parser.add_argument("--download", action="store_true", help="Fetch if missing")
    parser.add_argument("--query", help="Look up a new title instead of reporting test scores")
    parser.add_argument("--traces", type=Path, help="Optional local test predictions (JSONL)")
    args = parser.parse_args()
    if args.download and not args.data.exists():
        download(args.data)
    if not args.data.exists():
        parser.error("Missing snapshot. Pass --download or --data FILE.")
    if args.query is not None and args.traces:
        parser.error("Use --query or --traces separately.")
    with threadpool_limits(limits=1):
        result = evaluate(load_corpus(args.data), args.query, args.traces)
    print(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False))


if __name__ == '__main__':
    main()
