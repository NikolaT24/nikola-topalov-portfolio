# Invoice retrieval under competing evidence

Run from the repository root with Node.js 24.3 or later. These commands use local
files and the built-in Node runtime. No database or model endpoint is needed.

```sh
npm run invoice --silent < docs/invoice-example.json
npm run benchmark:invoice
npm run benchmark:compare
npm run benchmark:compare --silent -- --json > invoice-results.json
npm test
```

## Fresh transaction test

I froze the retrieval change before specifying [32 new orders](fresh.mjs) and
their [literal answers and minimal citations](fresh-gold.mjs). No new order
appears in the demo or the first 28 cases. The new ledgers mix zero to twelve
distractors, including plausible invoices on other lines and orders. There
are 20 answerable cases and 12 that require abstention. Cases include split
deliveries, disputed counts, duplicate invoices, credits, omitted documents
and a future invoice. This is a deliberately difficult synthetic sample with
repeated templates, not an estimate of field accuracy.

| Method | Selection | Exact | Answerable | Correct abstentions | Recall at 3 |
| --- | --- | ---: | ---: | ---: | ---: |
| Keyword | Score | 19/32 | 7/20 | 12/12 | 16/52 |
| Keyword | Scoped | 30/32 | 18/20 | 12/12 | 45/52 |
| Hybrid | Score | 20/32 | 8/20 | 12/12 | 20/52 |
| Hybrid | Scoped | 31/32 | 19/20 | 12/12 | 47/52 |

**What still fails.** BUY-1108 needs an invoice and four signed installments.
Both policies abstain because only four passages can be cited. BUY-9427 has
the title “Faktura” and no matching English invoice terms. Keyword search
misses it. Concept matching recovers it. No labels were dropped or adjusted.

**How selection works.** The default scoped policy keeps the score ranking
when every positive-scoring authority for the question and line is already
in the first four. Otherwise it takes the highest-scoring scoped authorities
first, then fills remaining places from the other hits. Within each group the
original similarity order is preserved. Scores stay unchanged, so displayed
scores may no longer be descending. Eligibility uses document kind, order,
line, SKU and shipment. No numeric answer, expected citation or test key
enters selection. The same proof checks apply to both policies.

The [paired runner](compare.mjs) compares the old score-only window and the
new window on identical inputs. Its baseline matched the previous patch on
both sets, case for case. The [measured summary](summary.json) is checked by
the test suite. Use the JSON command above for every ranked ID and finding.
The UK award search has a separate dataset and no shared score.

## Earlier 28 orders, now regression tests

Both scoped modes now pass **28/28** with **31/33** required documents in
the first three. For PO-933, both cite P7 and H2 and compute EUR 43.40 minus
EUR 24.80. The following table preserves the original **score-only** run.

One question per synthetic transaction, 28 distinct target orders. Both retrieval
methods see the same inputs. Each call goes through question parsing, time and
omission filtering, ranking, reconciliation and answer rendering. The evaluator
never hands the investigator a list of relevant documents.

| Method | Exact | Answerable | Required abstentions | False support | Document recall at 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Keyword | 27/28 | 12/13 | 15/15 | 0/15 | 29/33 |
| Hybrid | 27/28 | 12/13 | 15/15 | 0/15 | 29/33 |

First run on Node.js 24.24.0. Both methods scored 4/4 on scope, 3/3 on conflicts,
5/5 on partial shipments, 3/3 on duplicate and lookalike invoices, 7/7 on credits,
5/5 on additional abstention controls and 0/1 on retrieval stress.

**PO-933 was answerable.** The expected difference was +EUR 18.60. Three
messages took the first three positions. Keyword ranked the order fourth and
lost the invoice. Hybrid ranked the invoice fourth and lost the order. Both
abstained. Two other questions each needed four sources, so even ideal ranking
could place at most 31 of these 33 required documents in the top three.

The [transactions](transactions.mjs) and [literal answer key](gold.mjs) were
specified before implementation, separately from the demo and development
tests. Neither imports production code. The same author specified the synthetic
cases and implemented the rules. This is a transaction holdout, with known
task types and some familiar question forms. It measures neither blind
third-party validation nor performance on real invoices. Once published, these
cases are regression data. Use fresh transactions to evaluate future tuning.

The [scorer](evaluate.mjs) compares status, exact English answer and the exact
unordered citation set. Every citation must have been retrieved. Abstention
requires the standard insufficient-evidence response and no citations. Recall
counts each required question/document pair once at rank three. The JSON
includes expected and actual findings, ranked IDs, missing IDs and category
totals. The tests also check order invariance and deliberately corrupt answers,
citations and retrieval. The original 12 demo checks and the UK Contracts
Finder title retrieval benchmark have separate data, metrics and commands.

## Investigate a different order

Pass a JSON request on standard input as in the [example](../docs/invoice-example.json),
or call `investigateInvoice(request)` from [model.ts](../src/evidence/model.ts).
The example nets a GBP 2.45 credit against GBP 17.15 billed, leaving GBP 14.70,
which is GBP 4.90 above the order.

- Provide `query`, `mode` (keyword or hybrid), `scope` (orderId, lineId, sku,
  shipment), `asOf` (inclusive UTC, seconds or three fractional digits and Z)
  and `sources`. Optional `omit` excludes one ID. Invalid timestamps and
  malformed request metadata are input errors. Keep document IDs unique.
- Each source has an ID, orderId, at, kind, title and text. Title and text
  drive ranking. Structured line fields supply facts. Free text is not
  parsed into accounting records. English and German questions use a
  restricted grammar. The general API returns a canonical English answer.
- An invoice must uniquely match the scoped shipment and line. Multiple
  invoices for the same scope, even under different IDs, are ambiguous.
  Duplicate visible IDs invalidate the snapshot. Other orders, SKUs, lines
  and shipments cannot substitute for missing documents.
- For delivery use one signed, closed **Goods receipt**, or signed increments
  with consecutive `part` values starting at 1 in timestamp order. Only the
  last part closes the shipment. Use `unreceivedBilledUnits: 0` on earlier
  parts. The final shortfall plus all received units must equal the original
  billed quantity. Open, gapped or conflicting counts cannot prove delivery.
  Separate shipments are assessed separately.
- For variance supply a **Purchase order** and **Invoice** at the same unit
  price and currency. Use nonnegative integer quantities and exact totals
  in two-decimal minor units. A **Credit note** uses positive commercial
  quantities and references the invoice by `line.invoiceId` in the same
  shipment. Each credit must match the price and currency, be no earlier
  than the invoice and keep aggregate credits within the billed quantity.
  Net difference is invoice minus visible credits minus order. An explicit
  question about a credit needs a visible credit. Credits never change
  receipt quantities or prove payment.
- The full visible snapshot can veto an answer. Only the top four positive
  hits can support it. Proofs needing more than four records abstain.
  The caller supplies the ledger snapshot. Withholding a credit changes
  the visible balance. The result cannot certify that the ledger is complete.

The web demo, SQLite search and optional model adapter remain scoped to the
published example. Rebuild an existing demo index with `npm run cli -- index`
after updating the model.
