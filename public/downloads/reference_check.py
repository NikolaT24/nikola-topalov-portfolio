"""Replay the buyer-reference checks on 24 small UBL invoice fragments.

Run `python3 reference_check.py` for the counterexamples or add `--json` for
the whole matrix. A pass covers only these two Peppol BIS Billing rules:

https://docs.peppol.eu/poacc/billing/3.0/rules/ubl-peppol/PEPPOL-EN16931-R003/
https://docs.peppol.eu/poacc/billing/3.0/rules/ubl-peppol/DE-R-015/

Each synthetic party has a single, unambiguous postal country. The fixtures
omit unrelated fields and deliberately include whitespace-only references.
"""

from __future__ import annotations

import argparse
import json
import xml.etree.ElementTree as ET
from itertools import product


NS = {
    "ubl": "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
    "cbc": "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
    "cac": "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
}
COUNTRIES = ("DE", "AT")
REFERENCES = {"missing": None, "blank": "   ", "present": "FIN-42"}


def invoice_xml(seller: str, buyer: str, reference: str, order: bool) -> bytes:
    invoice = ET.Element(ET.QName(NS["ubl"], "Invoice"))

    def field(parent: ET.Element, name: str, text: str | None = None) -> ET.Element:
        prefix, tag = name.split(":")
        child = ET.SubElement(parent, ET.QName(NS[prefix], tag))
        child.text = text
        return child

    field(invoice, "cbc:ID", "INV-204")
    if REFERENCES[reference] is not None:
        field(invoice, "cbc:BuyerReference", REFERENCES[reference])
    if order:
        purchase_order = field(invoice, "cac:OrderReference")
        field(purchase_order, "cbc:ID", "PO-1042")

    for role, country in (("Supplier", seller), ("Customer", buyer)):
        account = field(invoice, f"cac:Accounting{role}Party")
        party = field(account, "cac:Party")
        address = field(party, "cac:PostalAddress")
        location = field(address, "cac:Country")
        field(location, "cbc:IdentificationCode", country)
    return ET.tostring(invoice, encoding="utf-8")


def check(xml: bytes) -> tuple[bool, bool | None]:
    """Return R003 and DE-R-015, with None for a rule outside its scope."""
    invoice = ET.fromstring(xml)
    if invoice.tag != ET.QName(NS["ubl"], "Invoice"):
        raise ValueError("Expected a UBL Invoice")

    def country(role: str) -> str:
        path = (
            f"cac:Accounting{role}Party/cac:Party/cac:PostalAddress/"
            "cac:Country/cbc:IdentificationCode"
        )
        code = invoice.findtext(path, namespaces=NS)
        if code not in COUNTRIES:
            raise ValueError(f"Unknown {role.lower()} country in fixture")
        return code

    # R003 tests element presence, even when the element has no text.
    references = invoice.findall("cbc:BuyerReference", NS)
    order_id = invoice.find("cac:OrderReference/cbc:ID", NS)
    base = bool(references) or order_id is not None
    if (country("Supplier"), country("Customer")) != ("DE", "DE"):
        return base, None

    # XPath normalize-space treats only space, tab, LF and CR as whitespace.
    domestic = any("".join(ref.itertext()).strip(" \t\n\r") for ref in references)
    return base, domestic


def cases():
    for seller, buyer, reference, order in product(
        COUNTRIES, COUNTRIES, REFERENCES, (False, True)
    ):
        base, domestic = check(invoice_xml(seller, buyer, reference, order))
        yield {
            "seller": seller,
            "buyer": buyer,
            "reference": reference,
            "order": order,
            "base": base,
            "domestic": domestic,
            "passes": base and domestic is not False,
        }


def main():
    parser = argparse.ArgumentParser(description="Compare two Peppol reference checks.")
    parser.add_argument("--json", action="store_true", help="print all fixture results")
    args = parser.parse_args()
    rows = list(cases())
    if args.json:
        print(json.dumps(rows, indent=2))
        return

    missed = [row for row in rows if row["base"] and not row["passes"]]
    print(f"INV-204 | {len(rows)} fixtures | {len(missed)} missed by R003 alone")
    for row in missed:
        order = "PO-1042" if row["order"] else "no-order"
        fixture = f"{row['seller']}-{row['buyer']}/{row['reference']}/{order}"
        print(f"{fixture:24}  R003 pass   DE-R-015 fail")


if __name__ == "__main__":
    main()
