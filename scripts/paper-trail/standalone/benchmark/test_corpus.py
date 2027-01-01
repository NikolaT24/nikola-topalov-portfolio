"""Offline checks on invented processes. No registry data is required."""

import gzip
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import corpus


def process(number):
    place = "North South East West Central Park Hill Lake River".split()[number - 1]
    return {
        "ocid": f"ocds-test-{number}",
        "tender": {
            "status": "complete",
            "title": f"{place} school library furniture",
            "description": (
                f"Local schools in the {place} district need new reading desks and benches "
                "with shelves for books in their main study rooms before autumn."
            ),
        },
        "awards": [{
            "status": "active",
            "documents": [{
                "url": "https://www.contractsfinder.service.gov.uk/Notice/"
                       f"00000000-0000-0000-0000-{number:012d}"
            }],
            "value": {"currency": "GBP", "amount": 104.25},
        }],
    }


class CorpusTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "test.jsonl.gz"

    def load(self, *rows):
        raw = "".join(json.dumps(row) + "\n" for row in rows).encode()
        self.path.write_bytes(gzip.compress(raw))
        with patch.object(corpus, "SHA256", hashlib.sha256(raw).hexdigest()):
            return corpus.load_corpus(self.path)

    def test_reordered_input_keeps_identical_partitions(self):
        rows = [process(n) for n in [5, 1, 2]]
        docs = self.load(*rows)
        self.assertEqual(docs, self.load(*reversed(rows)))
        self.assertEqual([d.split for d in docs], ["train", "test", "validation"])
        self.assertEqual(docs[0].amount, "104.25")

    def test_all_members_of_duplicate_groups_are_removed(self):
        rows = [process(i) for i in range(1, 8)]
        # Different reference numbers, identical retrieval words.
        rows[0]["tender"]["title"] += " 2021"
        rows[1]["tender"]["title"] = "ＮORTH-school_library furniture 2024"
        rows[2]["tender"]["description"] = rows[3]["tender"]["description"] + " RFQ10"
        rows[4]["awards"][0]["documents"] = rows[5]["awards"][0]["documents"]
        self.assertEqual([d.ocid for d in self.load(*rows)], ["ocds-test-7"])

    def test_no_title_copy_even_after_identifier_removal(self):
        a, b = process(1), process(2)
        a["tender"]["description"] += " NORTH school_library-FURNITURE"
        b["tender"]["description"] += " South school 2024 library furniture"
        with self.assertRaisesRegex(ValueError, "No unambiguous"):
            self.load(a, b)

    def test_short_or_unusable_text(self):
        row = process(1)
        row["tender"]["title"] = "North R7 school 95 https://example.org/furniture"
        other = process(2)
        other["tender"]["description"] = "contact manager@example.org"
        with self.assertRaisesRegex(ValueError, "No unambiguous"):
            self.load(row, other)

    def test_integer_amounts_are_not_rounded_through_a_float(self):
        row = process(1)
        for amount in (2**53 + 1, 10**320):
            with self.subTest(amount=amount):
                row["awards"][0]["value"]["amount"] = amount
                self.assertEqual(self.load(row)[0].amount, str(amount))

    def test_bad_award_values(self):
        for amount in [0, -1, True, "12", float("inf"), float("nan"), None]:
            row = process(1)
            row["awards"][0]["value"]["amount"] = amount
            with self.subTest(amount=amount), self.assertRaisesRegex(ValueError, "No unambiguous"):
                self.load(row)

    def test_no_partial_or_ambiguous_evidence(self):
        rows = [process(i) for i in range(1, 7)]
        rows[0]["tender"]["status"] = "cancelled"
        rows[1]["awards"] *= 2
        rows[2]["awards"][0]["status"] = "pending"
        rows[3]["awards"][0]["value"]["currency"] = "USD"
        rows[4]["awards"][0]["documents"][0]["url"] += "?unverified"
        rows[5]["awards"][0]["documents"] = None
        with self.assertRaisesRegex(ValueError, "No unambiguous"):
            self.load(*rows)

    def test_invalid_input_fails_with_line_number(self):
        for bad in [process(1), {}, None]:
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, "OCID at line 2"):
                self.load(process(1), bad)
        self.path.write_bytes(gzip.compress(b"{invalid}"))
        with self.assertRaisesRegex(ValueError, "Invalid JSON at line 1"):
            corpus.load_corpus(self.path)

    def test_custom_input_is_explicit_and_warns(self):
        expected = self.load(process(1))
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            corpus.load_corpus(self.path)
        with self.assertWarnsRegex(UserWarning, "not directly comparable"):
            self.assertEqual(expected, corpus.load_corpus(self.path, allow_changed=True))

    def test_download_fallback_verifies_decompressed_archive_and_reuses_cache(self):
        payload = b"{}\n"
        replies = [OSError("offline"), io.BytesIO(gzip.compress(payload, compresslevel=1))]
        with patch.object(corpus, "SHA256", hashlib.sha256(payload).hexdigest()), \
                patch("urllib.request.urlopen", side_effect=replies) as get:
            self.assertEqual(corpus.download(self.path), self.path)
            self.path.write_bytes(gzip.compress(payload, compresslevel=9))
            self.assertEqual(corpus.download(self.path), self.path)
            self.assertEqual([c.args[0] for c in get.call_args_list], [corpus.SOURCE, corpus.FALLBACK])

    def test_invalid_deflate_block_uses_verified_fallback(self):
        payload = b"{}\n"
        # A valid gzip header followed by a reserved DEFLATE block type.
        broken = gzip.compress(payload, mtime=0)[:10] + b"\x07"
        replies = [io.BytesIO(broken), io.BytesIO(gzip.compress(payload))]
        with patch.object(corpus, "SHA256", hashlib.sha256(payload).hexdigest()), \
                patch("urllib.request.urlopen", side_effect=replies) as get:
            self.assertEqual(corpus.download(self.path), self.path)
        self.assertEqual([c.args[0] for c in get.call_args_list], [corpus.SOURCE, corpus.FALLBACK])
        self.assertEqual(gzip.decompress(self.path.read_bytes()), payload)

    def test_mismatch_never_creates_or_overwrites_cache(self):
        changed = gzip.compress(b"{}\n")
        with patch("urllib.request.urlopen", return_value=io.BytesIO(changed)):
            with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
                corpus.download(self.path)
        self.assertFalse(self.path.exists())
        self.path.write_bytes(changed)
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            corpus.download(self.path)
        self.assertEqual(self.path.read_bytes(), changed)


if __name__ == "__main__":
    unittest.main()
