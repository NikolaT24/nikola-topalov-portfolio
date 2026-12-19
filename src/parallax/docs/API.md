# Checking a trace

The CLI and HTTP service share the [same checker](../src/checker.ts). Both run locally on Node.js 24.3 or later. No package install, API key or model provider is required.

## CLI

Run these commands from the repository root. The argument is a raw trace file. Optional arguments after the filename are a proposed order of operation IDs.

```sh
node cli.mjs examples/incident.json
node cli.mjs examples/incident.json B W A
```

The program prints one JSON report. Exit code 0 means the check completed. Inspect `analysis.legal` and, when present, `proposal.valid` to decide whether to accept the result. Exit code 2 means invalid input or usage. An unexpected runtime failure returns a nonzero code.

## Loopback service

Start the server with `node api.mjs`. It binds to `127.0.0.1:8787`. Set `PORT` to a decimal integer from 1 through 65535 to use a different port. The checker keeps no history. It accepts no code, URLs, credentials or tools from a suggested explanation.

```sh
curl -sS http://127.0.0.1:8787/healthz
curl -sS http://127.0.0.1:8787/v1/check \
  -H 'Content-Type: application/json' --data-binary @- <<'JSON'
{
  "trace": {
    "initial": 0,
    "ops": [
      { "id": "W", "kind": "write", "value": 1, "start": 0, "end": 5 },
      { "id": "A", "kind": "read",  "value": 1, "start": 1, "end": 2 },
      { "id": "B", "kind": "read",  "value": 0, "start": 3, "end": 4 }
    ]
  },
  "order": ["B", "W", "A"]
}
JSON
```

`GET /healthz` returns `{"status":"ok"}` while the service is running. It stays responsive during a search. `POST /v1/check` accepts the envelope above. Omit `order` for analysis alone.

### Why the suggested order fails

```json
{
  "analysis": {
    "legal": false,
    "cost": 1,
    "order": ["B", "W", "A"],
    "relaxed": [["A", "B"]],
    "states": 6
  },
  "proposal": { "valid": false, "reason": "time" }
}
```

The proposed order reproduces both values. But A completed at tick 2 before B began at tick 3. Any valid serialization must put A first among those two reads. The optimizer returns the closest explanation of the values and the real-time pair it had to reverse. The independent verifier checks the proposal against the original constraints.

- `cost = 0` means the trace is linearizable and `order` is a legal witness.
- A positive cost counts the fewest reversed real-time pairs among all value-consistent orders. Each pair in `relaxed` points from the earlier operation to the later operation in the recording. The count does not measure clock skew or identify the root cause.
- When no ordering can explain the values, both `cost` and `order` are null. In that case the empty `relaxed` list offers no witness.
- `states` counts distinct search states visited, including the terminal state when reached.
- The verifier gives one reason, in order of precedence. `permutation` means duplicate, missing or unknown IDs. `time` means a reversed precedence. `value` means a read disagrees with the register. A passing order returns `ok`.

## Input contract

Use one common timeline, such as a single observer's event counter. A read or write must have completed. Two calls with `a.end <= b.start` require A to precede B. Overlapping calls may be serialized in either order if the observed values allow it.

| Field           | Constraint                                                                      |
| --------------- | ------------------------------------------------------------------------------- |
| `trace.initial` | Initial register value                                                          |
| `trace.ops`     | Array of 1–12 operations, each with exactly the five fields shown               |
| `id`            | Unique case-sensitive ASCII identifier matching `^[A-Za-z][A-Za-z0-9_-]{0,15}$` |
| `kind`          | `read` or `write`                                                               |
| `value`         | The value returned by a read or assigned by a write                             |
| `start`, `end`  | Invocation and completion ticks with `start < end`                              |
| `order`         | Optional array of at most 12 syntactically valid IDs                            |

All numeric fields must be nonnegative safe integers. Use plain integer literals and unique JSON keys. The reader rejects decimals, exponent notation, duplicate keys (including escaped equivalents) and unknown fields. The CLI file and HTTP body each have a 16 KiB limit. Send uncompressed UTF-8 JSON. For HTTP, use `application/json` with an optional UTF-8 charset.

## Failure handling

| HTTP status | Meaning                                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------- |
| 200         | The check completed, including an impossible trace or rejected proposal                             |
| 400         | Malformed JSON, invalid UTF-8 or an unexpected health check body                                    |
| 404 / 405   | Unknown path or wrong method                                                                        |
| 413 / 415   | Oversized body or unsupported media type or encoding                                                |
| 422         | Invalid shape, duplicate field, non-integer literal or out-of-range data                            |
| 503         | The service is draining or both computation slots are occupied. Respect `Retry-After` when present. |
| 500 / 504   | Internal check failure or timeout. No verdict is available.                                         |

Application errors contain a short JSON code such as `{"error":"invalid_input"}`. The HTTP parser can also reject bad framing or slow requests before dispatch.

Each accepted search runs in its own short-lived worker thread with a ten-second deadline. Up to two searches run at once. There is no waiting queue. A disconnected request keeps its slot until the worker stops. The server caps open connections at 32. On SIGTERM or SIGINT it stops listening and allows up to eleven seconds for open connections to finish.

The service is a local development tool. Keep it on loopback. It has no authentication or persistent storage. Treat any proposed order, including a suggestion from an AI assistant, as untrusted input.
