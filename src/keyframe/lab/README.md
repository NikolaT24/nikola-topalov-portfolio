# Keyframe • One Secret, four readers

A file has changed on disk. Has the running application picked it up?

This experiment builds one Docker image, loads it into a disposable [kind](https://kind.sigs.k8s.io/docs/user/quick-start/) cluster, and rotates a single Kubernetes Secret while the original Node process keeps running. The same process reads the same key four ways. There is no network service or external credential provider.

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
- This checks the generation observed by each reader. It neither revokes a credential nor tests whether a database accepts it. It makes no claim about open connections, real provider leases, production readiness or downtime.
