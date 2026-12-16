"""Offline retrieval, leakage and decision checks. No registry access needed."""
import json
import unittest
from pathlib import Path

import numpy as np
from threadpoolctl import threadpool_limits

from corpus import Award
from evaluate import compare, correct_at_one, metrics, review
from retrieval import Candidates, DEPTH, Index, choose_margin, citation, fit, ranked


class RankingTests(unittest.TestCase):
    def test_index_retrieves_text_but_drops_references(self):
        index = Index(["school meals fruit kitchen", "council waste disposal equipment"])
        hits = index.shortlist(["school kitchen", "disposal", "PO42 2024", "unseen"])
        docs, _ = ranked(hits, hits.features[:, 0], 4)
        self.assertEqual(docs[:, 0].tolist(), [0, 1, -1, -1])

    def test_empty_query_is_not_evidence(self):
        hits = Index(["orchard fruit trees"]).shortlist(["", "99", "a"])
        self.assertEqual(hits.features.shape, (0, 12))
        docs, _ = ranked(hits, np.array([]), 3)
        self.assertTrue((docs == -1).all())
        self.assertIsNone(citation([], -1))

    def test_max_depth_and_score_ties(self):
        hits = Index(["water pipes"] * (DEPTH + 2)).shortlist(["water"])
        self.assertEqual(hits.document.tolist(), list(range(DEPTH)))
        docs, _ = ranked(hits, np.ones(DEPTH), 1)
        self.assertEqual(docs[0].tolist(), list(range(DEPTH)))

    def test_citation_must_be_correct_even_when_prices_match(self):
        docs = [Award("x", "", "", "200", "link1", "test"),
                Award("y", "", "", "200", "link2", "test")]
        ranks = np.array([[1, 0], [1, -1]])
        correct = correct_at_one(ranks, docs)
        self.assertEqual(correct.tolist(), [False, True])
        scores = metrics(ranks, correct, np.ones(2, bool))
        self.assertEqual(scores["top1"], .5)
        self.assertEqual(scores["top5"], 1)

    def test_only_training_pairs_can_change_the_fit(self):
        rng = np.random.default_rng(2)
        x = rng.random((301, 12))
        y = (x[:, 0] < .45).astype(int)
        groups = np.array([0] * 300 + [1])
        train = np.array([True, False])
        with threadpool_limits(limits=1):
            model = fit(Candidates(groups, y, x), train)
            y[-1] = 1 - y[-1]
            x[-1] = np.full(12, 1e6)
            other = fit(Candidates(groups, y, x), train)
            np.testing.assert_array_equal(model.predict_proba(x), other.predict_proba(x))

    def test_margin_uses_only_eligible_queries_and_keeps_ties(self):
        margin = np.array([.1, .4, .4, .9, .9])
        correct = np.array([False, False, True, True, False])
        eligible = np.array([True, True, True, True, False])
        self.assertEqual(choose_margin(margin, correct, eligible), .9)
        self.assertIsNone(choose_margin(margin, correct, np.ones(5, bool)))
        self.assertIsNone(review(correct, ~np.ones(5, bool))["precision"])

    def test_paired_counts_include_regressions(self):
        before = np.array([False, True, False, True])
        result = compare(before, ~before)
        self.assertEqual((result["gained"], result["lost"], result["delta"]), (2, 2, 0))

    def test_published_results_reconcile(self):
        result = json.loads(Path(__file__).with_name("results.json").read_text())
        self.assertEqual(sum(result[k] for k in ("train", "validation", "test")), result["descriptions"])
        diff = result["difference"]
        self.assertEqual(result["bm25"]["exact"] + diff["gained"] - diff["lost"],
                         result["reranked"]["exact"])
        triage = result["triage"]
        self.assertEqual(triage["test"]["accepted"] + triage["sent_to_review"], result["test"])
        self.assertGreaterEqual(triage["validation"]["precision"], .95)
        self.assertEqual(result["bm25"]["top20"], result["reranked"]["top20"])


if __name__ == "__main__":
    unittest.main()
