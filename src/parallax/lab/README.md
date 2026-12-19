# A write caught between two reads

A client sends one write to **east**. While that request remains open, it gets a new value from east and then asks **west** for the same register. Can both replies be explained by one atomic register?

## Run the experiment

From the repository root, use Node.js 24.3 or later. No package installation is necessary.

```sh
node --test lab/*.test.mjs
node lab/driver.mjs
```

The driver starts two HTTP servers on ephemeral loopback ports in one process. It runs both policies, prints one JSON record per trial and closes both servers. Each record contains `policy`, the observed `trace` and the checker's `analysis`. Copy the **trace field** into the checker to replay a run.

To run the same driver against two Kubernetes pods on a Linux development host with Docker, kind, kubectl, Node.js, tar and Bash installed, use

```sh
bash lab/run.sh
```

The script packages four inputs, builds one image, creates a disposable kind cluster, and starts separate east and west pods behind their own ClusterIP services. The driver runs as a second process inside east. Standard output contains the two JSON records. Build and cluster progress go to standard error. The runner checks both pods for unexpected restarts.

Each invocation uses a random cluster name, a private kubeconfig and an explicit kubectl context. Cleanup removes the cluster and tagged image on normal exit, ordinary failures, INT and TERM. A forced kill can leave resources behind. Docker may keep base images and build cache. Use a local development daemon with permission to create kind clusters.

## How to read the result

| Policy    | Read A on east | Read B on west | Atomic order | Minimum reversed pairs |
| --------- | -------------: | -------------: | ------------ | ---------------------: |
| `local`   |              1 |              0 | Impossible   |                      1 |
| `primary` |              1 |              1 | W, A, B      |                      0 |

Each trial starts with a distinct register at 0. The writer installs 1 on east and pauses replication behind a barrier. The driver waits for the barrier, completes read A, starts read B, receives its answer and then releases the writer. East sends the update to west and acknowledges the original write only after west confirms receipt.

With local reads, A requires W to precede A. B requires W to follow B. Those values force the order B, W, A. But A returned before B was invoked. Reversing that one observed pair would explain the values. The recorded history itself remains impossible.

With primary routing, west forwards B to east while the update is still pending. Both readers see 1. This trades an extra network hop and dependence on east for a compatible order in this run.

**Clock model.** A single client numbers each invocation and completion. W spans events 0–5, A spans 1–2 and B spans 3–4. A timer limits stalled requests but never chooses the interleaving. Readiness probes, barrier control, internal replication and preflight or final checks sit outside the measured history. There is no cross-pod clock comparison.

## Fixture protocol

Replace `{policy}` with `local` or `primary`. The two policies have separate one-shot registers so no reset can race a delayed response.

| Endpoint                      | Destination | Effect                                                        |
| ----------------------------- | ----------- | ------------------------------------------------------------- |
| `GET /ready`                  | Either      | Identifies the replica                                        |
| `GET /v1/registers/{policy}`  | Either      | Returns the observed value                                    |
| `PUT /v1/registers/{policy}`  | East        | Installs 1, waits at the barrier, replicates and acknowledges |
| `GET /lab/gate/{policy}`      | East        | Reports the barrier phase                                     |
| `POST /lab/gate/{policy}`     | East        | Releases one pending writer                                   |
| `PUT /lab/replicate/{policy}` | West        | Installs the update once                                      |

The only PUT body is the JSON number `1`, sent as one byte with `Content-Type: application/json` and `Content-Length: 1`. Send the byte without compression. Release a waiting writer with a bodyless POST. Malformed fixture values or a release with a body get 400. An out-of-phase write or release gets 409. A five-second barrier timeout or failed replication invalidates that trial. The tests cover these cases, two racing writers and repeated release requests.

The internal control endpoints are intentionally unauthenticated. Keep this synthetic experiment inside the disposable cluster or on loopback. The pods use a non-root identity, read-only root filesystem, dropped capabilities, no API token and no external ingress. The two pods run on a single kind node. This experiment makes no claims about production durability, partitions, failover or correctness in all possible executions.
