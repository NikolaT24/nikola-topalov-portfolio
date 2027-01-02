# Keyframe • One Secret, four readers

A file has changed on disk. Has the running application picked it up?

This experiment builds one Docker image, loads it into a disposable [kind](https://kind.sigs.k8s.io/docs/user/quick-start/) cluster, and rotates a single Kubernetes Secret while the original Node process keeps running. The same process reads the same key four ways. The original run observes versions only. The [authentication experiment](#authentication-experiment) adds a loopback HTTP issuer.

## Run locally

Use Linux with Node.js 24.3 or later, Bash, Docker, kind and kubectl. Docker must be running on a **local development host** with enough capacity for one kind node. The first run may pull both the Node and kind base images.

From the project root, run

```sh
node --test lab/probe.test.mjs
bash lab/run.sh
```

The first command needs only Node. It exercises file replacement, pinned inodes, early and failed reloads, and a real child process receiving SIGHUP. The second runs the cluster experiment. It creates a private temporary kubeconfig and a unique cluster and image tag. Cleanup runs on exit, including ordinary failures and interrupts. Docker can retain downloaded base images and build cache. A forced kill can leave the generated cluster behind.

## What the script checks

| Observation         | Reopened file | Application cache | Environment | `subPath` |
| ------------------- | ------------- | ----------------- | ----------- | --------- |
| Startup             | old           | old               | old         | old       |
| Projection observed | new           | old               | old         | old       |
| SIGHUP handled      | new           | new               | old         | old       |
| Replacement Pod     | new           | new               | new         | new       |

[Recorded observations](observed.json) from [the first cluster run](https://github.com/NikolaT24/nikola-topalov-portfolio/actions/runs/50440643718/job/155635853742) match the four rows above. In that run the file first showed the new marker at +65 seconds, the cache at +66 seconds, and all four readers at +70 seconds. These are sample times for one trial. The browser's tick counts come from a separate model.

The table gives the expected states. The script prints elapsed seconds at observation time. The probe samples every 250 ms and writes a line only when its categorical observations change. The runner polls the latest line every two seconds and checks the container restart count at each stage. The first three observations must come from the original Pod. The fourth must come from a different one.

A normal Secret volume updates [eventually](https://kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod). The probe reopens the file on every sample. The cache reloads only when this application handles SIGHUP. A successful reload **before** the new file arrives can still load the old generation. This is covered by a deterministic test instead of racing the kubelet.

A [Secret injected into the environment](https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#define-container-environment-variables-using-secret-data) stays unchanged in an existing process. A `subPath` file mount does not receive automatic Secret updates. The script triggers a rolling Deployment restart to replace both. A 180-second observation timeout fails the experiment without inferring an upper bound on propagation time.

## Boundaries

- Only two fixed, public fixture strings have meanings. Keep real credentials out of this lab. Unknown or missing inputs produce categorical states and cannot displace a valid cached generation.
- The probe runs without root, a service account token, a writable root filesystem or Linux capabilities. The host runner uses the disposable cluster's administrator context to create resources, read logs and send a signal via `kubectl exec`.
- The original `npm run lab` checks the generation observed by each reader. It makes no claim about open connections, real provider leases, production readiness or downtime.

## Authentication experiment

From the repository root on Linux or macOS with Node.js 24.3 or later, run

```sh
npm test
npm run auth
```

Open the printed `index.html` directly. Switch between **HTTP outcomes** and **Recovery latency**. The report is self-contained and works offline. Each invocation writes a fresh, ignored directory in `lab/reports/` with the dashboard and `results.json`. The latter contains an array of trials with a policy, elapsed times in milliseconds, per-checkpoint generations and responses, per-reader counters and a `passed` flag. Remove the directory to discard a run.

The local command runs both policies. Append `-- early` or `-- deferred` to select one. A child process runs the same worker as the container. Atomic file replacement, a hard link, SIGHUP and a fresh child exercise the four readers. Local mode adds 125 ms before reload and again before replacement to separate observations. It does not measure kubelet delivery.

### Run in kind

Use the Linux prerequisites above. Each command creates and removes its own cluster and image using the same isolation and cleanup as the original run.

```sh
npm run lab:auth -- early
npm run lab:auth -- deferred
```

The default cluster policy is early. The runner changes the Deployment command to launch the HTTP worker, leaves its security context and mounts intact, and uses `kubectl exec` to make control calls inside the Pod. It checks for zero restarts and a different active Pod after rollout. Unexpected reader states, restarts, timeouts and unexpected HTTP results fail the run. The first three stages through cutover and the reload must all use the original Pod.

### What changes between runs

The worker starts with a single accepted generation, then mints a second before updating the marker. Four concurrent, independent `POST /login` requests run at each checkpoint. The issuer receives only the selected bearer in an HTTP header. It returns an empty 204 for an accepted bearer or an empty 401 otherwise. The check uses actual responses. There is no retry or session reuse.

| Checkpoint                         | Readers on the new generation | Expected 401s, early | Expected 401s, deferred |
| ---------------------------------- | ----------------------------- | -------------------: | ----------------------: |
| Startup                            | None                          |                    0 |                       0 |
| Projection during overlap          | Reopened file                 |                    0 |                       0 |
| Cutover, early policy retires old  | Reopened file                 |                    3 |                       0 |
| SIGHUP handled                     | File and cache                |                    2 |                       0 |
| Replacement ready                  | All four                      |                    0 |                       0 |
| Final, deferred policy retires old | All four                      |                    0 |                       0 |

Compare projection with cutover. The reader states are identical while the acceptance policy changes. A passing early trial therefore contains five rejections in 24 attempts. A deferred trial contains zero in 24. These counts describe the six checkpoints, not a continuous failure rate.

**Recovery** is the interval from a reader's first observed 401 to its next observed 204, including across replacement. The host timestamps each completed batch with one monotonic clock. The interval includes checkpoint spacing, command overhead and rollout time. It cannot resolve the instant between samples when a reader became usable. A null value means no rejection if the count is zero or no observed recovery otherwise. Timeouts on login, connection errors and unexpected statuses count as errors, separately from 401s. A trial with any such error fails.

### Isolation and limits

Keep real secrets out of the lab. Only the original two public markers enter files, environment variables or Kubernetes. Each marker selects a random synthetic bearer held only in worker memory. Unknown values never become bearer bytes. The issuer and control listener bind to IPv4 loopback. There is no Service, published port, remote credential validation or API key. Use a trusted development host, since another process sharing loopback could disrupt the experiment. Avoid HTTP debug tracing and packet capture.

A replacement starts its own issuer with fresh synthetic values. The controller restores the intended acceptance policy before sampling. The comparison measures reader behavior under a generation policy. It does not test persistence of provider state, draining Pods, existing sessions or production outage duration.

### Optional DogStatsD export

The default run sends no metrics outside the process. To send a passing trial to a listener you operate on `127.0.0.1:8125` over UDP, add the explicit flag last.

```sh
npm run auth -- early --dogstatsd
npm run lab:auth -- deferred --dogstatsd
```

The [DogStatsD datagrams](https://docs.datadoghq.com/extend/dogstatsd/datagram_shell/) contain only numeric values and fixed tags. Each reader emits counts for `keyframe.auth.attempts`, `keyframe.auth.failures` and `keyframe.auth.errors`, plus a `keyframe.auth.recovery_ms` gauge only when recovery is observed. Group by `mode` (local or kind), `policy` (early or deferred) and `reader` (volume, loaded, environment or subpath). Invalid trials stay local. UDP delivery is best effort. Use the local JSON for exact per-run values. No Agent is installed or configured. An existing forwarding Agent may send metrics to a paid service.
