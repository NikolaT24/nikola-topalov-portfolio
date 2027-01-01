# Paper Trail

[![Paper Trail invoice and reference tests](https://github.com/NikolaT24/Paper-Trail/actions/workflows/test.yml/badge.svg?branch=main&event=push)](https://github.com/NikolaT24/Paper-Trail/actions/workflows/test.yml) [![UK procurement retrieval tests](https://github.com/NikolaT24/Paper-Trail/actions/workflows/retrieval.yml/badge.svg?branch=main&event=push)](https://github.com/NikolaT24/Paper-Trail/actions/workflows/retrieval.yml)

**Can you trace a procurement decision back to the right document?** I built a search benchmark on UK public awards and a bilingual invoice investigator that shows when the evidence is insufficient.

[Try the award search examples](https://nikolatopalov.com/work/paper-trail/#contracts) · [Reproduce the search benchmark](benchmark/) · [Investigate an invoice](https://nikolatopalov.com/work/paper-trail/#demo) · [Deutsch](https://nikolatopalov.com/de/work/paper-trail/#contracts) · [License and reuse](#license-and-reuse)

## Finding a public award from a tender title

I filtered 73,931 UK Contracts Finder records into **18,760 searchable descriptions**. For each held-out title, I checked the first result against the linked procurement ID, award amount and source notice.

| Method | Exact first result on 7,665 titles | Correct record in top five |
| --- | ---: | ---: |
| BM25 | 4,679 · 61.04% | 76.05% |
| BM25 + gradient-boosted reranker | **4,786 · 62.44%** | **77.81%** |

The reranker fixed 126 mistakes and introduced 19. I also tested a rule that flags uncertain results for review. It kept 3,084 searches, of which 2,929 were correct. The [error analysis](benchmark/#which-matches-deserve-a-second-look) explains why even high-scoring answers still require verification.

[Python code](benchmark/retrieval.py) · [Results JSON](benchmark/results.json) · [Data and attribution](benchmark/DATA.md) · [Offline tests](benchmark/test_retrieval.py)

## Investigating an invoice

**Can the warehouse confirm that two extra units arrived?** A supplier invoiced 14 units against an order for 12. One signed receipt shows 14, but the order number is off by one digit.

[Investigate the delivery](https://nikolatopalov.com/work/paper-trail/?compare=delivery-before&replay=en-hybrid#demo) · [Deutsch](https://nikolatopalov.com/de/work/paper-trail/?compare=delivery-before&replay=de-hybrid#demo) · [Run locally](#run-locally) · [Technical guide](docs/guide.md)

[![At 10:00 UTC, PO-1042 authorizes 12 units and INV-204 bills 14. The receipt for 14 belongs to PO-1041. Open the interactive case.](docs/order-at-1000.svg)](https://nikolatopalov.com/work/paper-trail/?compare=delivery-before&replay=en-hybrid#demo)

The TypeScript demo answers English and German procurement questions using six synthetic records. Public awards alone cannot establish delivery or payment. Change the time or withhold a document to see which conclusions the remaining evidence supports.

## Replay the case

| Evidence available | Finding | Citations |
| --- | --- | --- |
| [10:00 UTC](https://nikolatopalov.com/work/paper-trail/?compare=delivery-before&replay=en-hybrid#demo) | The signed receipt belongs to a different order. The delivered quantity is unknown. | None |
| [11:15 UTC](https://nikolatopalov.com/work/paper-trail/?compare=delivery-after&replay=en-hybrid#demo) | The final count confirms 12 units. The two extra billed units never arrived in this shipment. | `INV-204` and `GR-118` |
| [11:15 UTC without GR-118](https://nikolatopalov.com/work/paper-trail/?compare=delivery-after&replay=en-hybrid-withheld#demo) | The system withdraws the delivery finding. The invoice alone cannot establish receipt. | None |

The **€49 difference** is a separate question. The order and invoice establish it before the warehouse count arrives. Two additional units at €24.50 explain the full amount. [Inspect the calculation](https://nikolatopalov.com/work/paper-trail/?compare=variance-before&replay=en-hybrid#demo).

## Run in Codespaces

[Open Paper Trail in Codespaces](https://codespaces.new/NikolaT24/Paper-Trail). Run `npm run demo` to see the answer change when the signed receipt appears and disappear when you withhold it. Run `npm start` and open port **4174** in **Ports** for the decision explorer.

The workspace provides Node.js 24 and Python 3.12. Once setup has installed the pinned packages in `.venv`, run `.venv/bin/python -B -m unittest discover -s benchmark` for the offline retrieval tests. The [full benchmark](benchmark/#reproduce-the-scores) downloads the public archive only when you request it.

## Run locally

Use **Node.js 24.3 or later**. The first two commands use built-in Node modules and require no API key or package installation.

```sh
npm run demo
npm test
npm start
```

The demo prints all three findings and compares both retrieval methods. The server hosts a local decision explorer at [127.0.0.1:4174](http://127.0.0.1:4174/). Use the language switch to open the German edition. The full search interface is available in the [online demo](https://nikolatopalov.com/work/paper-trail/).

To inspect the SQL-backed retrieval trace, run these commands from the repository root.

```sh
npm run cli -- index
npm run cli -- trace "Were the two extra units delivered?"
npm run cli -- ask "Were the two extra units delivered?" --omit GR-118
```

The final command returns `insufficient` with `modelCalled: false`. See the [technical guide](docs/guide.md) for the REST endpoints, optional model integration and independent Python checks.

## How a finding is made

1. **Restrict the evidence.** The [retrieval engine](src/evidence/model.ts) filters by cutoff time and removes any withheld record.
2. **Rank the passages.** Both methods expand recognized questions with procurement terms. Keyword search scores word matches with TF-IDF. Hybrid search weights that score at 28% and a hand-built concept score at 72%.
3. **Check the claim.** The evidence rules check the order, line, shipment and quantities required for the question. A high-ranked passage can still be ineligible as a citation.
4. **Verify optional model output.** The [local adapter](scripts/paper-trail/llm.mjs) accepts a selection only when the required document IDs and quotations match the retrieved passages. The application supplies the conclusion.

## Invoice regression checks

| Method | Correct findings and citation sets | Required documents in the top three |
| --- | ---: | ---: |
| Keyword | 12/12 | 10/10 |
| Hybrid | 12/12 | 10/10 |

The [answer key](src/evidence/evaluation.ts) covers **five questions with two required sources each** and **seven that require abstention**. Passing requires the expected status, answer and exact citation set. These are regression checks on one synthetic order. The separate invoice holdout below uses other orders. Real model output remains unmeasured.

[Compare 24 bilingual searches](https://nikolatopalov.com/work/paper-trail/#translation) · [Inspect evaluation tests](tests/evidence-evaluation.test.mjs) · [Review the SQLite checks](tests/evidence-sqlite.test.mjs)

## Invoice retrieval on new orders

Support messages can repeat a question almost word for word. On PO-933 they
pushed a required record out of the first four hits. The investigator now
reserves room for matching, positive-scoring documents when a necessary
document type would otherwise be displaced. Both methods recovered the
**€18.60** difference with the original order and invoice.

| Fresh synthetic transactions | Score alone | Scoped selection | Required abstentions |
| --- | ---: | ---: | ---: |
| Keyword | 19/32 | 30/32 | 12/12 |
| Hybrid | 20/32 | 31/32 | 12/12 |

These 32 transactions were specified after the selection rule was frozen.
The earlier 28 cases now serve as regressions. Both methods pass 28/28.
The [invoice report](invoice-benchmark/) covers misses, evidence recall,
and the limits of synthetic testing. The UK title benchmark is separate.

```sh
npm run invoice --silent < docs/invoice-example.json
npm run benchmark:compare
```

## Related experiments

- [Invoice decisions](src/evidence/decision.ts) compare all 16 combinations of an order, invoice, signed receipt and hypothetical credit note. The explorer shows the fewest record changes needed to alter a finding.
- [Buyer references](src/reference-check.ts) compare two e-invoicing rules on 24 small XML examples. A [Python implementation](public/downloads/reference_check.py) independently reconstructs the fixtures. These examples cover only the two named rules.

## License and reuse

**Copyright © 2026 Nikola Topalov. All rights reserved.** You may inspect and test this project privately to evaluate my work. The [Personal Portfolio Review License](LICENSE) permits only the temporary copies needed for that review. Please delete them when you finish.

Copying the code into another project, adapting it, publishing it or deploying your own version requires my prior written permission, even for noncommercial use. The [notice](NOTICE) lists third-party terms and explains the rights that remain in force for earlier releases.

## Data credits

The search benchmark uses [UK Contracts Finder via the Open Contracting Partnership](https://data.open-contracting.org/en/publication/128). Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
