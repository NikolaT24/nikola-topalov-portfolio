# Keyframe

**When can the old credential stop working?** Three pods have the same new file. One process still holds the old version. Keyframe finds two executions where changing a single process's polling phase flips the outcome of a fresh login.

[Standalone repository and bilingual demo](https://github.com/NikolaT24/Keyframe) · [Interactive experiment](https://nikolatopalov.com/work/keyframe/) · [Deutsch](https://nikolatopalov.com/de/work/keyframe/) · [Docker and Kubernetes experiment](lab/README.md) · [Model](model.ts) · [Independent replay](model.test.mjs)

![All three volumes have v2 at tick four. Process C still holds v1.](keyframe.svg)

## Reproduce the counterexample

Run from this directory with Node.js 24.3 or later. No dependencies or credentials are required.

```sh
node cli.mjs poll 4
node cli.mjs read 4
node cli.mjs env 10
node cli.mjs subpath 7 --rollout
npm test
npm run auth
```

The CLI prints a JSON report. Each row of a trace corresponds to pod A, B or C in order. `mount` is the first tick with v2 in the full diagnostic volume. `phase` gives the polling offset. `loaded` is the first tick a new request uses v2, or `null` if it never will. The histogram counts failing schedules for every cut from 0 to 10.

| At tick 4             | Pod A | Pod B | Pod C | Fresh authentication        |
| --------------------- | ----- | ----- | ----- | --------------------------- |
| File arrives          | 1     | 2     | 4     | All three files are current |
| First run, v2 loaded  | 1     | 2     | 4     | All three succeed           |
| Second run, v2 loaded | 1     | 2     | 7     | C fails                     |

C reads at ticks 0 and 4 in the first run. In the second it reads at 3 and 7. A monitor of the three mounted volumes sees the same sequence in both runs. No rule using just that sequence can tell the two outcomes apart at tick 4.

## What the checker proves

At tick 0 the issuer accepts v2 alongside v1. Each tick processes file delivery, polling, any scheduled replacement, retirement of v1 at the selected cut and finally one fresh authentication per pod. A schedule fails if any of the three attempts at that cut uses v1.

- Each pod has four possible delivery ticks (1–4) and four polling offsets (0–3). A poll reads when `tick % 4 === phase`. This gives 16³ = 4,096 indexed schedules. The same indices are retained when a policy ignores an offset. Counts are not empirical probabilities.
- In `poll` mode ten of the sixteen choices for each pod load in time for tick 4. Exactly 10³ = 1,000 schedules pass and 3,096 fail. The latest first successful read is 4 + 3 = 7.
- In `read` mode all pods reopen the full volume for each request. The last delivery is at tick 4. In `env` and `subpath`, only C changes its source and A and B keep polling. C's startup value or pinned file stays old until replacement.
- With `--rollout`, A, B and C are replaced at ticks 5, 6 and 7. Each replacement starts with v2. The checker assumes successful, instantaneous replacement with no overlapping or draining pods.
- The model aggregates the maximum load time across each triple and builds a cumulative count. The test oracle independently steps through time, checks counts across 360,448 schedule and cutover combinations and replays the reported witnesses. A missing witness means that outcome is impossible under the selected assumptions.

## Measure authentication

Run `npm run auth` on Linux or macOS to compare retiring the old generation after projection with waiting until the process is replaced. Open the printed HTML file to explore HTTP responses and observed recovery times. The adjacent JSON contains the six checkpoints for each policy. Both use a synthetic loopback issuer. No external account or agent is needed.

For a disposable Kubernetes cluster on Linux, see [the lab guide](lab/README.md) and run `npm run lab:auth -- early` and `npm run lab:auth -- deferred`. The two policies issue 24 requests each. [The two cluster runs](https://github.com/NikolaT24/Keyframe/actions/runs/53230031049) recorded five rejections under early retirement and zero under deferred retirement. [The recorded results](auth-observed.json) include recovery times and the source revision.

## Where the model stops

The ticks are illustrative. Kubernetes places no four-tick bound on Secret delivery. The model excludes long-lived sessions, old replicas still serving traffic, retries, failed rollouts and external credential providers. A real decision needs evidence from the running consumers and the issuer. A healthy pod and a current file alone cannot supply that evidence.

The [separate cluster lab](lab/) uses Docker and kind to observe one Secret through four readers before and after a reload and a rolling replacement. It uses public fixture markers and never connects to a real credential store. See the upstream guidance on [Secret volumes and subPath](https://kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod) and [environment variables](https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#define-container-environment-variables-using-secret-data).

© 2026 Nikola Topalov. [Personal Portfolio Review License](https://github.com/NikolaT24/Keyframe/blob/main/LICENSE).
