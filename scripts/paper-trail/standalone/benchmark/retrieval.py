"""Two-stage retrieval. Only description text enters the index."""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.feature_extraction.text import CountVectorizer, TfidfTransformer

from corpus import tokens

DEPTH = 20


def pairs(words):
    return set(zip(words, words[1:]))


def trigrams(words):
    text = " ".join(words)
    return {text[i:i+3] for i in range(len(text) - 2)}


@dataclass
class Candidates:
    query: np.ndarray
    document: np.ndarray
    features: np.ndarray


class Index:
    """BM25 shortlist, followed by features for the shortlisted text pairs."""

    def __init__(self, descriptions):
        self.words = [tokens(text) for text in descriptions]
        self.bigrams = [pairs(t) for t in self.words]
        self.grams = [trigrams(t) for t in self.words]
        self.vocabulary = CountVectorizer(analyzer=list)
        counts = self.vocabulary.fit_transform(self.words).astype(float)
        self.transformer = TfidfTransformer(sublinear_tf=True)
        self.tfidf = self.transformer.fit_transform(counts).T.tocsr()
        # BM25, positive Robertson IDF, k1=1.2, b=0.75.
        size = counts.shape[0]
        df = np.bincount(counts.indices, minlength=counts.shape[1])
        weights = np.log1p((size - df + .5) / (df + .5))
        self.idf = {w: weights[i] for w, i in self.vocabulary.vocabulary_.items()}
        length = np.asarray(counts.sum(axis=1)).ravel()
        normalizer = 1.2 * (.25 + .75 * length / length.mean())
        counts.data = (2.2 * counts.data * weights[counts.indices]
                       / (counts.data + np.repeat(normalizer, np.diff(counts.indptr))))
        self.bm25 = counts.T.tocsr()

    def shortlist(self, titles):
        """Return nonzero matches only. Resolve equal scores by stable document order."""
        rows, docs, features = [], [], []
        for offset in range(0, len(titles), 128):
            batch = [tokens(text) for text in titles[offset:offset + 128]]
            counts = self.vocabulary.transform(batch)
            cosine = (self.transformer.transform(counts) @ self.tfidf).toarray()
            counts.data.fill(1)
            scores = (counts @ self.bm25).tocsr()
            for i, words in enumerate(batch):
                region = slice(scores.indptr[i], scores.indptr[i + 1])
                ids, values = scores.indices[region], scores.data[region]
                top = np.lexsort((ids, -values))[:DEPTH]
                if not len(top):
                    continue
                terms, phrases, grams = set(words), pairs(words), trigrams(words)
                weight = math.fsum(self.idf.get(w, 0) for w in terms)
                for rank, j in enumerate(top):
                    d = ids[j]
                    body = self.words[d]
                    shared = terms.intersection(body)
                    common = len(grams & self.grams[d])
                    rows.append(offset + i)
                    docs.append(d)
                    features.append((
                        values[j], cosine[i, d], rank, values[j] / values[top[0]],
                        len(terms), len(body), len(shared) / len(terms),
                        math.fsum(self.idf[w] for w in shared) / weight,
                        len(terms.intersection(body[:20])) / len(terms),
                        len(phrases & self.bigrams[d]) / max(1, len(phrases)),
                        common / max(1, len(grams)),
                        common / max(1, len(self.grams[d])),
                    ))
        return Candidates(np.asarray(rows, dtype=int), np.asarray(docs, dtype=int),
                          np.asarray(features, dtype=float).reshape((-1, 12)))


def fit(candidates, train):
    # Each title and its linked description have the same row index. A missed
    # positive stays missed: never inject the answer into the candidate list.
    mask = train[candidates.query]
    targets = candidates.query[mask] == candidates.document[mask]
    if len(np.unique(targets)) < 2:
        raise ValueError("Training requires both matching and nonmatching candidates")
    return HistGradientBoostingClassifier(
        max_iter=100, max_leaf_nodes=15, min_samples_leaf=40,
        l2_regularization=2, early_stopping=False, random_state=42,
    ).fit(candidates.features[mask], targets)


def ranked(candidates, scores, n):
    """Pack variable-length groups. Missing hits are -1, never valid citations."""
    order = np.lexsort((np.arange(len(scores)), -scores, candidates.query))
    rows = candidates.query[order]
    first = np.cumsum(np.bincount(rows, minlength=n)) - np.bincount(rows, minlength=n)
    column = np.arange(len(rows)) - first[rows]
    docs = np.full((n, DEPTH), -1, dtype=int)
    confidence = np.zeros((n, DEPTH))
    docs[rows, column] = candidates.document[order]
    confidence[rows, column] = scores[order]
    return docs, confidence


def choose_margin(margin, correct, eligible, target=.95):
    """Maximize validation coverage at target precision. Never split tied scores."""
    levels = np.unique(margin[eligible])
    for threshold in levels:
        selected = eligible & (margin >= threshold)
        if correct[selected].mean() >= target:
            return float(threshold)
    return None


def citation(awards, index):
    if index < 0:
        return None
    doc = awards[index]
    return {"ocid": doc.ocid, "gbp": doc.amount, "notice": doc.url}
