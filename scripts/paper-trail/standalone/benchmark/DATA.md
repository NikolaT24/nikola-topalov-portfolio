# UK Contracts Finder benchmark

Given a tender title, which published procurement description does it belong to, and what amount did the buyer award? The benchmark uses **18,760 UK public procurements**. Each retained process has a single award, a distinct description and a citation back to the source.

## Check a label

Open the UK Cabinet Office’s [record API](https://www.contractsfinder.service.gov.uk/apidocumentation/Notices/1/GET-Published-OCDS-Record). Each link below opens a JSON record. Under `records[0].compiledRelease`, compare `tender.title` and `tender.description` with `awards[0].value`. The Open Contracting ID (`ocid`) ties them together.

| Official record | Query split | Published award |
| --- | --- | ---: |
| [County Hall datacentre circuits](https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/ocds-b5fd17-0006aee3-8103-4124-ba90-5fb32866229f) | Training | £32,400.00 |
| [Resource allocation system](https://www.contractsfinder.service.gov.uk/Published/OCDS/Record/ocds-b5fd17-0008b6ce-c362-46f6-b55e-d102e0b00e25) | Test | £291,588.30 |

The amount comes from the retrieved record. The system does not predict prices. An award records a procurement decision and cannot prove delivery, invoicing or payment. Those questions belong to Paper Trail’s separate synthetic case.

## Rebuild the corpus

From the repository root, use Python 3.10 or newer. The loader uses only the Python standard library. The first command fetches and verifies a 47 MB archive. The second prints the split counts. The last command runs offline tests on invented records.

```sh
python benchmark/corpus.py
python -c "from collections import Counter; from benchmark.corpus import load_corpus; print(Counter(d.split for d in load_corpus()))"
python -m unittest discover -s benchmark -p "test_corpus.py"
```

The cache lives at `benchmark/data/128-2024.jsonl.gz`. The [pinned OCP release 4495](https://fastly.data.open-contracting.org/downloads/united_kingdom_contracts_finder_releases/4495/2024.jsonl.gz) is preferred. If it is unavailable, the downloader tries the [registry’s 2024 export](https://data.open-contracting.org/en/publication/128/download?name=2024.jsonl.gz). Both must pass the same check. The repository contains no bulk records.

| Fingerprint | SHA-256 |
| --- | --- |
| Decompressed JSONL, byte for byte | `2ee19a8e8e52ea8e28e01289805c9c084cb6f78b7e3e4c1565ff9f1bbac1fbc6` |
| Retained OCIDs, sorted, UTF-8, LF after every ID | `4e220465d520d7ec5220985db219ef1da00acdf76cadb51dab0613a5487fa5c2` |

A different gzip compression level is harmless. If the JSONL changes, loading fails with the expected and observed hashes. A failed download leaves existing files intact. The registry periodically rebuilds historical exports. For reproduction, keep a verified copy or use the pinned release. For a different gzipped Contracts Finder archive, call `load_corpus(path, allow_changed=True)` explicitly and record `snapshot_sha256(path)`. The loader warns because results from different archives are not directly comparable.

## Selection and split

The source is the Open Contracting Partnership’s [2024 UK Contracts Finder export](https://data.open-contracting.org/en/publication/128), compiled on 3 December 2026. Each JSON line represents one procurement process in the [Open Contracting Data Standard](https://standard.open-contracting.org/latest/en/schema/reference/). The year refers to the registry export. Individual awards can carry different dates.

| Retention rule, applied in order | Remaining |
| --- | ---: |
| Distinct procurement processes in the export | 73,931 |
| At least one award | 56,923 |
| Complete tender and exactly one award | 55,177 |
| Active award, positive finite numeric GBP amount and official notice URL | 53,813 |
| At least three title tokens and twenty description tokens after normalization | 26,682 |
| No complete normalized title phrase in the description | 23,349 |
| Same length requirements using retrieval tokens | 21,757 |
| No complete title phrase in the description using retrieval tokens | 20,707 |
| Remove every member of a repeated title, description or notice URL group | **18,760** |

[The loader](corpus.py) normalizes Unicode with NFKC, folds case and separates alphanumeric words at punctuation and underscores. The retrieval tokenizer first strips URLs and email addresses, then keeps alphabetic tokens longer than one character. Duplicate and phrase checks run on **both** representations. For example, two titles that differ only by a year cannot appear on opposite sides of the split. The loader rejects missing or repeated OCIDs. If several official notice URLs exist on the sole award, it selects the lexicographically first one.

The split uses the integer value of SHA-256 over the UTF-8 OCID modulo 10. It is independent of file order. The index contains all 18,760 descriptions. Only the query labels are split.

| Remainder | Title queries | Use |
| --- | ---: | --- |
| 0–4 | 9,187 | Train the reranker |
| 5 | 1,908 | Select the review threshold |
| 6–9 | 7,665 | Report final retrieval results |

This evaluates English title lookup against a fixed collection. The queries come from published titles. Real user questions, German-language performance and future notices require separate evaluation. Related buyers and similar templates can remain across splits. The filters exclude short notices, repeated titles and multi-award processes, so the scores apply to this subset.

## Attribution

UK Cabinet Office, Contracts Finder, via the Open Contracting Partnership Data Registry. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

The [registry’s data quality notes](https://data.open-contracting.org/en/publication/128) describe missing supplier details, encoding issues, implausible dates and occasionally invalid document URLs. The benchmark checks the notice URL format locally. Live records may change after publication.
