# Can an AI explain the trace?

A convincing answer can account for every value and still violate the clock. Ask an assistant for a candidate order, then use an independent checker to challenge it. This workflow needs only Node.js 24. It makes no network requests and reads no account credentials.

## Reproduce the review

1. Run `node review.mjs prompt incident`. Paste only this built-in synthetic prompt into your approved coding assistant, or use one of the recorded suggestions below. Keep real logs, customer identifiers and credentials out of the conversation.
2. Save the reply as plain text in `suggestion.json` outside the repository. Treat it as data. Never paste assistant output into a shell command.
3. From the project root, run `node review.mjs check incident < ../suggestion.json` if you saved the file one directory above the repository. Repeat with `overlap` and `unwritten`. To replay the first challenge without an assistant, use the fixed input below.

```sh
printf '%s\n' '{"order":["B","W","A"]}' | node review.mjs check incident
```

The example intentionally exits **1**. Exit **0** means the checker agrees with the proposed order or impossibility claim. Exit **1** means it refutes the proposal. Exit **2** indicates invalid usage or malformed input. The reply must be a single UTF-8 JSON object of at most 512 bytes. Use the original ASCII IDs literally. Omit extra fields, duplicate keys, Markdown and commentary.

## Three AI-generated review hypotheses

These are deliberately chosen examples, including a mistake. They do not measure model accuracy.

| Case        | Suggested reply           | What the check establishes                                                                                     |
| ----------- | ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `incident`  | `{"order":["B","W","A"]}` | This order explains both values. But A finishes at tick 2 before B starts at 3. It reverses one required pair. |
| `overlap`   | `{"order":["B","W","A"]}` | Moving B’s start to tick 1 lets the reads overlap. The same order now respects time and values.                |
| `unwritten` | `{"order":null}`          | B reports 2. The register starts at 0 and the only write sets 1. No rearrangement can produce 2.               |

An invalid order rules out that candidate alone. For a null reply the checker solves the whole bounded problem before accepting the claim. In `analysis`, a positive cost counts real-time pairs that the best value-compatible order reverses. A null cost means even dropping all time constraints cannot explain the reads. Neither result identifies the faulty service or justifies rewriting timestamps.

## Asynchronous review

Open a discussion with the commit ID, fixture name, candidate JSON, exit code and the first conflicting pair or value. Ask the recorder owner **“Did one observer capture the response from A before invoking B, or did we compare clocks from different hosts?”** If the ordering is uncertain, request a single-observer replay. Ask the API owner whether the endpoint promises atomic reads.

Accept a change when a second reviewer can reproduce the original failure, verify a legal order for the intended fix, and rerun `node --test tests/review.test.mjs` with all three controls passing. Keep the synthetic failure as a regression case. A passing trace only establishes consistency for those observed calls.
