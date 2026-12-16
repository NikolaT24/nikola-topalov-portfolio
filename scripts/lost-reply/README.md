# The lost reply

A client asks for a purchase order for 12 units and receives a timeout. Did the order reach the ledger? This experiment moves the interruption across a SQLite commit and retries the purchase with two policies.

## Run locally

Use Node.js 24.3 or later. Run these commands from the extracted project root. The runner uses Node's built-in SQLite driver and needs no package installation.

```sh
node scripts/lost-reply/cli.mjs after same
node scripts/lost-reply/cli.mjs after changed
node scripts/lost-reply/cli.mjs before changed
node scripts/lost-reply/cli.mjs
node --test tests/retry.test.mjs tests/retry-sqlite.test.mjs
```

Calling the CLI with no arguments prints all four scenarios as JSON. Each policy gets a new temporary database file. The writer closes its connection after each attempt. A separate reader inspects the ledger after the first timeout and after the retry. The runner removes its temporary files when it finishes.

## Read a run

Both clients see one timeout. `before` stages the first order and rolls back its transaction. `after` commits the transaction and discards the reply. The plain policy inserts on every successful attempt. The keyed policy reuses the same purchase intent key, `PO-7F2`, for both attempts.

| First interruption | Retry quantity | Plain ledger after retry | Keyed ledger after retry | Keyed retry response                            |
| ------------------ | -------------: | ------------------------ | ------------------------ | ----------------------------------------------- |
| Before commit      |             12 | 12 units                 | 12 units                 | 201, creates PO-1001                            |
| Before commit      |             18 | 18 units                 | 18 units                 | 201, creates PO-1001                            |
| After commit       |             12 | 12 + 12 units            | 12 units                 | 201, replays PO-1001                            |
| After commit       |             18 | 12 + 18 units            | 12 units                 | 409, key already used with a different quantity |

In the JSON output, `first` and `retry` give the client's observations. `afterTimeout` and `final` give the orders, total units and stored key count read from disk.

## Transaction and failure checks

`scripts/lost-reply/sqlite.mjs` opens a write transaction with `BEGIN IMMEDIATE` before looking up the key. A new keyed request inserts the order and its receipt in that transaction. The receipt stores the unique key, a SHA-256 fingerprint of the normalized one-field body, a foreign key to the order, and the original status and response body. A matching retry can return the stored response. A changed quantity conflicts with a committed receipt. A rolled-back first attempt leaves the key free.

`src/retry.ts` supplies the in-memory model used by the interactive study. The SQLite implementation runs independently. Its tests compare ledger contents and client observations across all eight combinations of interruption, retry payload and policy. Additional checks exercise three failure modes.

- A second database connection attempts the same key while the first writer holds its transaction open. It observes SQLite's busy result, explicitly retries after commit and obtains the original response.
- A database trigger interrupts the receipt insert after the order insert. The transaction rolls back both effects.
- A child process exits with its database connection open, before or after commit. A new connection in the parent retries with 18 units and inspects the recovered ledger.

The timeout and HTTP status are simulated. The transactions, database files, write locks and process exits are real. The experiment covers one local database and a quantity-only request. Its guarantee depends on retaining the receipt for the retry and including every guarded effect in the same transaction.
