# Paper Trail technical guide

[Project overview](../README.md) · [Case data and retrieval](../src/evidence/model.ts) · [HTTP routes](../server/evidence.ts) · [Tests](../tests/)

Run commands from the repository root with Node.js 24.3 or later. The local web app and CLI read the same synthetic case. The web service uses an in-memory index. The CLI persists the concept vectors in SQLite so you can inspect a search across separate processes.

## Inspect a search

```sh
npm run cli -- index
npm run cli -- search "Wurden die zwei zusätzlichen Stück geliefert?"
npm run cli -- trace "Were the two extra units delivered?" --stage before
npm run cli -- trace "Were the two extra units delivered?" --stage after
npm run cli -- trace "Were the two extra units delivered?" --omit GR-118
```

The [index builder](../scripts/paper-trail/index.mjs) writes `paper-trail.sqlite` in a transaction. To use a different file, pass the same `--db path/to/index.sqlite` to every command. Readers open the file in read-only mode and reject a stale fingerprint after changes to the retrieval model. Rerun `index` to rebuild it.

`search` scores the sparse concept vectors directly. SQLite joins matching dimensions, filters by timestamp and omission, then sums products of unit-normalized weights. The vocabulary is defined in code. No embedding model is trained.

`trace` combines that score with word matches and returns up to four passages, a finding, citations and the model prompt. The retrieval tests compare SQL scores with an exhaustive cosine calculation. [Read the parity tests](../tests/evidence-sqlite.test.mjs).

## Query the HTTP API

Run `npm start` in one terminal. The server binds to `127.0.0.1` on port `4174` by default. Set `PORT` to change it. In another terminal, try the requests below.

```sh
curl -sS http://127.0.0.1:4174/api/v1/evidence/retrieve \
  -H 'Content-Type: application/json' \
  -d '{"query":"Were the two extra units delivered?","mode":"hybrid","stage":"after"}'
curl -sS http://127.0.0.1:4174/api/v1/evidence/evaluation
curl -sS 'http://127.0.0.1:4174/api/v1/evidence/decision?mask=7'
curl -sS 'http://127.0.0.1:4174/api/v1/evidence/decision?mask=15'
```

| Endpoint | Inputs | Response |
| --- | --- | --- |
| `POST /api/v1/evidence/retrieve` | A question of 1–300 characters in `query`, `mode` of `keyword` or `hybrid`, `stage` of `before` or `after`, and optionally an existing document ID in `omit` | Ranked passages, status, finding, citations and prompt |
| `GET /api/v1/evidence/evaluation` | None | Expected and observed results by case, method and retrieval depth |
| `GET /api/v1/evidence/decision` | An integer `mask` from 0 to 15 | Verdict, missing records, conflicts and the shortest changes leading to another verdict |

The mask adds four record values. The order contributes 1, the invoice 2, the receipt 4 and a hypothetical credit 8. With mask 7, the invoice exceeds the order and signed receipt by €49. Mask 15 adds the credit and resolves the discrepancy. The credit belongs only to the decision experiment. It never enters the historical search index. The app cannot authorize payments.

## Connect an optional model

A compatible chat-completions server can select supporting passages. Use an endpoint you trust with the query and synthetic records. The browser never needs a key.

1. Serve an instruction-following model and copy [`.env.example`](../.env.example) to `.env`.
2. Set `PAPER_TRAIL_LLM_URL` and the exact served ID in `PAPER_TRAIL_MODEL`. Set `PAPER_TRAIL_API_KEY` only if required. Keep credentials out of Git.
3. Build the index and run the CLI with the environment file.

```sh
npm run cli -- index
node --env-file=.env scripts/paper-trail/cli.mjs ask "Were the two extra units delivered?"
node --env-file=.env scripts/paper-trail/cli.mjs investigate "Were the two extra units delivered?"
node --env-file=.env scripts/paper-trail/cli.mjs investigate "Were the two extra units delivered?" --omit GR-118
```

**`ask`** runs the evidence check first. With insufficient evidence it returns immediately without calling a model. Otherwise the model can select required records and copy passages verbatim, or abstain.

**`investigate`** requires named tool calls. The first request asks for `search_evidence` with no arguments. The client owns the question, cutoff, omitted record and database path. If local evidence is insufficient, it stops after the first request. Otherwise a second request supplies the retrieved context. Inspect `modelCalls` and `steps` in the output.

The adapter rejects malformed JSON, unknown or duplicate IDs, missing required evidence, altered quotations and extra fields. [Model tests](../tests/evidence-llm.test.mjs) and [tool-call tests](../tests/evidence-tools.test.mjs) use a local HTTP server with scripted responses. The retrieval scores are independent of these simulations.

## Verify the XML examples

Open [the reference explorer](http://127.0.0.1:4174/#reference-check) after starting the server. Compare [PEPPOL-EN16931-R003](https://docs.peppol.eu/poacc/billing/3.0/rules/ubl-peppol/PEPPOL-EN16931-R003/) and [DE-R-015](https://docs.peppol.eu/poacc/billing/3.0/rules/ubl-peppol/DE-R-015/) with the same invoice fields.

The test matrix varies supplier country, buyer country, buyer reference and order reference. Three of the 24 examples pass the general check and fail the additional German check. One has a buyer reference containing only spaces. Its XML element exists, yet the normalized value is empty.

Use Python 3.10 or later with the standard library. The fixtures are minimal XML fragments for these two checks only.

```sh
python3 public/downloads/reference_check.py
python3 public/downloads/reference_check.py --json
python3 -B tests/native/test_reference_check.py
```

## Reproduce the tests

```sh
npm ci --ignore-scripts
npm test
npm run test:python
npm run demo
```

The [GitHub Actions workflow](../.github/workflows/test.yml) runs these checks without a model server. The [bilingual comparison](../tests/evidence-comparison.test.mjs) covers three questions in two languages, at two times, with two retrieval methods. This gives 24 runs distinct from the twelve English regression cases.
