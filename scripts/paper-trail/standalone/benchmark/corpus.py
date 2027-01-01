"""Load a pinned UK Contracts Finder snapshot without exposing raw records."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from decimal import Decimal
import gzip
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile
import unicodedata
import urllib.request
import warnings
import zlib

SOURCE = ("https://fastly.data.open-contracting.org/downloads/"
          "united_kingdom_contracts_finder_releases/4495/2024.jsonl.gz")
FALLBACK = "https://data.open-contracting.org/en/publication/128/download?name=2024.jsonl.gz"
DEFAULT_PATH = Path(__file__).resolve().parent / "data" / "128-2024.jsonl.gz"
# Hash the uncompressed bytes so re-gzipping an identical release is harmless.
SHA256 = "2ee19a8e8e52ea8e28e01289805c9c084cb6f78b7e3e4c1565ff9f1bbac1fbc6"
_NOTICE = re.compile(
    r"https://www\.contractsfinder\.service\.gov\.uk/Notice/"
    r"[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
)


@dataclass(frozen=True)
class Award:
    ocid: str
    title: str
    description: str
    amount: str
    url: str
    split: str


def _text(value: object) -> str:
    return " ".join(value.split()) if isinstance(value, str) else ""


def normalize(text: str) -> str:
    """Use the same comparison key for length, containment and duplicate checks."""
    return " ".join(re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", text).casefold()))


def tokens(text: str) -> list[str]:
    """Use the same text representation for duplicate checks and retrieval."""
    text = re.sub(r"https?://\S+|\S+@\S+", " ", text, flags=re.I)
    return [word for word in normalize(text).split() if len(word) > 1 and word.isalpha()]


def _candidate(row: dict) -> tuple[Award, tuple[str, ...]] | None:
    tender = row.get("tender")
    awards = row.get("awards")
    if not isinstance(tender, dict) or tender.get("status") != "complete":
        return None
    if not isinstance(awards, list) or len(awards) != 1:
        return None
    award = awards[0]
    if not isinstance(award, dict) or award.get("status") != "active":
        return None
    value = award.get("value")
    if not isinstance(value, dict) or value.get("currency") != "GBP":
        return None
    amount = value.get("amount")
    if type(amount) not in (int, Decimal) or amount <= 0:
        return None
    if isinstance(amount, Decimal) and (not amount.is_finite() or abs(amount.adjusted()) > 100):
        return None
    # Fixed-point formatting of an int would first convert it to float.
    price = str(amount) if isinstance(amount, int) else format(amount, "f")
    if "." in price:
        price = price.rstrip("0").rstrip(".")

    documents = award.get("documents")
    if not isinstance(documents, list):
        return None
    urls = sorted(
        d["url"] for d in documents
        if isinstance(d, dict) and isinstance(d.get("url"), str) and _NOTICE.fullmatch(d["url"])
    )
    if not urls:
        return None
    title, description = _text(tender.get("title")), _text(tender.get("description"))
    query, passage = normalize(title), normalize(description)
    if len(query.split()) < 3 or len(passage.split()) < 20 or f" {query} " in f" {passage} ":
        return None
    q_words, p_words = tokens(title), tokens(description)
    if len(q_words) < 3 or len(p_words) < 20:
        return None
    q_key, p_key = " ".join(q_words), " ".join(p_words)
    if f" {q_key} " in f" {p_key} ":
        return None
    ocid = row["ocid"]
    group = int(hashlib.sha256(ocid.encode()).hexdigest(), 16) % 10
    split = "train" if group < 5 else "validation" if group == 5 else "test"
    keys = (query, passage, q_key, p_key, urls[0])
    return Award(ocid, title, description, price, urls[0], split), keys


def _verify(digest: str, allow_changed: bool) -> None:
    if digest != SHA256:
        message = f"Snapshot SHA-256 mismatch. Expected {SHA256}, got {digest}."
        if not allow_changed:
            raise ValueError(message + " See DATA.md before evaluating another snapshot.")
        warnings.warn(message + " Results are not directly comparable.", stacklevel=3)


def load_corpus(path: Path | str = DEFAULT_PATH, *, allow_changed: bool = False) -> list[Award]:
    """Read gzipped OCDS JSONL. Discard every ambiguous title or description."""
    rows = []
    ids = set()
    # Count each field independently. A title can equal another record's URL
    # without creating an ambiguous title or an ambiguous URL.
    occurrences = Counter()
    digest = hashlib.sha256()
    with gzip.open(path, "rb") as stream:
        for number, line in enumerate(stream, start=1):
            digest.update(line)
            try:
                row = json.loads(line, parse_float=Decimal)
            except (ValueError, UnicodeError) as exc:
                raise ValueError(f"Invalid JSON at line {number}.") from exc
            ocid = row.get("ocid") if isinstance(row, dict) else None
            if not isinstance(ocid, str) or not ocid.strip() or ocid in ids:
                raise ValueError(f"Missing or duplicate OCID at line {number}.")
            ids.add(ocid)
            match = _candidate(row)
            if match:
                rows.append(match)
                occurrences.update(enumerate(match[1]))
    _verify(digest.hexdigest(), allow_changed)
    result = [
        doc for doc, keys in rows
        if all(occurrences[key] == 1 for key in enumerate(keys))
    ]
    if not result:
        raise ValueError("No unambiguous eligible awards. See DATA.md for inclusion rules.")
    return sorted(result, key=lambda doc: doc.ocid)


def snapshot_sha256(path: Path | str) -> str:
    """Fingerprint JSONL bytes, independent of compression level or gzip metadata."""
    digest = hashlib.sha256()
    with gzip.open(path, "rb") as stream:
        while block := stream.read(1024 * 1024):
            digest.update(block)
    return digest.hexdigest()


def download(path: Path | str = DEFAULT_PATH, *, allow_changed: bool = False) -> Path:
    """Cache a verified release. Never overwrite an existing file on a failed fetch."""
    target = Path(path)
    if target.exists():
        _verify(snapshot_sha256(target), allow_changed)
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    # The registry's annual URL can change when OCP recompiles a release.
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        part = Path(tmp) / "snapshot.gz"
        for source in (SOURCE, FALLBACK):
            try:
                with urllib.request.urlopen(source, timeout=90) as response, part.open("wb") as out:
                    shutil.copyfileobj(response, out, length=1024 * 1024)
                digest = snapshot_sha256(part)
            except (OSError, EOFError, zlib.error):
                if source == FALLBACK:
                    raise
                continue
            _verify(digest, allow_changed)
            part.replace(target)
            return target
    raise RuntimeError("Unable to download the Contracts Finder archive.")


if __name__ == "__main__":
    print(download())
