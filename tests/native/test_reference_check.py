"""Check the downloadable Python replay against the two published predicates."""

import json
import runpy
import subprocess
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[2] / "public/downloads/reference_check.py"
runner = runpy.run_path(str(SCRIPT))
check = runner["check"]
invoice_xml = runner["invoice_xml"]


class ReferenceCheckTest(unittest.TestCase):
    def test_all_24_fixtures(self):
        rows = json.loads(subprocess.check_output([sys.executable, SCRIPT, "--json"]))
        self.assertEqual(len(rows), 24)
        actual = {
            (r["seller"], r["buyer"], r["reference"], r["order"]): (
                r["base"], r["domestic"], r["passes"]
            )
            for r in rows
        }
        # Columns: R003, DE-R-015, combined outcome.
        german = {
            ("missing", False): (False, False, False),
            ("missing", True): (True, False, False),
            ("blank", False): (True, False, False),
            ("blank", True): (True, False, False),
            ("present", False): (True, True, True),
            ("present", True): (True, True, True),
        }
        other = {
            ("missing", False): (False, None, False),
            ("missing", True): (True, None, True),
            ("blank", False): (True, None, True),
            ("blank", True): (True, None, True),
            ("present", False): (True, None, True),
            ("present", True): (True, None, True),
        }
        for seller, buyer, expected in [
            ("DE", "DE", german),
            ("DE", "AT", other),
            ("AT", "DE", other),
            ("AT", "AT", other),
        ]:
            for (reference, order), outcome in expected.items():
                key = seller, buyer, reference, order
                self.assertEqual(actual[key], outcome, key)

    def test_xml_whitespace(self):
        xml = invoice_xml("DE", "DE", "present", False)
        for text in [b"", b" \t\r\n", b"&#x20;&#xA;&#xD;"]:
            self.assertEqual(check(xml.replace(b"FIN-42", text)), (True, False))
        # U+00A0 is whitespace to Python str.strip(), but not to XPath.
        self.assertEqual(check(xml.replace(b"FIN-42", b"&#160;")), (True, True))

    def test_namespace_and_path_matter(self):
        invoice = ET.fromstring(invoice_xml("DE", "DE", "missing", False))
        ET.SubElement(invoice, "BuyerReference").text = "wrong namespace"
        self.assertEqual(check(ET.tostring(invoice)), (False, False))
        with_order = invoice_xml("DE", "DE", "missing", True)
        self.assertEqual(check(with_order), (True, False))

    def test_unclassified_country_does_not_skip_the_domestic_check(self):
        xml = invoice_xml("DE", "AT", "missing", True)
        with self.assertRaises(ValueError):
            check(xml.replace(b">AT<", b"><"))

    def test_summary_lists_the_three_counterexamples(self):
        summary = subprocess.check_output([sys.executable, SCRIPT], text=True)
        self.assertIn("24 fixtures", summary)
        self.assertEqual(
            [line.split()[0] for line in summary.splitlines()[1:]],
            ["DE-DE/missing/PO-1042", "DE-DE/blank/no-order", "DE-DE/blank/PO-1042"],
        )


if __name__ == "__main__":
    unittest.main()
