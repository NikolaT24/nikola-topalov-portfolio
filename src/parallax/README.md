# Parallax

**A telescope publishes a new image. A sees a star. B asks later and gets the old sky. Could one atomic register produce both replies?**

[Replay the incident](https://nikolatopalov.com/work/parallax/#experiment) · [Deutsch](https://nikolatopalov.com/de/work/parallax/#experiment) · [Kubernetes evidence](https://github.com/NikolaT24/Parallax/actions/runs/50446168020/job/155653628052) · [HTTP API](docs/API.md) · [AI review](docs/review.md)

[![Two views of one field. A sees the star in image 1. B sees image 0 after A has returned. Both calls happen during W.](parallax.svg)](https://nikolatopalov.com/work/parallax/#experiment)

The star is fictional. The requests ran over HTTP between two Kubernetes pods.

The trap is that the write **hasn’t finished**. Each read, examined alone, is perfectly reasonable. Together they expose a contradiction.

## Try to explain the two replies

The image starts at 0. The only write W publishes 1. A reads 1, so W must take effect before A. B reads 0, so B must take effect before W. But A finishes before B starts. Draw those three constraints and you get a cycle.

![B must read the old value before W writes. W must write before A reads the new value. A finishes before B starts, closing the cycle.](docs/read-cycle.png)

[Move B’s start to tick 2](https://nikolatopalov.com/work/parallax/?start=2&mode=local#experiment). A has finished, so the cycle remains. [Move it one tick earlier](https://nikolatopalov.com/work/parallax/?start=1&mode=local#experiment). Now the calls overlap and the order **B → W → A** is possible. The values haven’t changed.

## Reproduce the incident

Node.js 24.3 or later. No package installation, credentials or cloud account required.

```sh
npm test
npm run replay
node cli.mjs examples/incident.json B W A
npm start
```

Open [the English lab](http://127.0.0.1:4173/) or [the German lab](http://127.0.0.1:4173/de/). The editor works offline. Run `npm run build` for a static copy in `dist/`. Use `npm run api` to start the [bounded local HTTP service](docs/API.md) on port 8787.

### Same recorder, different routing

The writer pauses between updating east and replicating to west. A single client records calls and replies using an event counter. No comparison of machine clocks is needed. The [first cluster run](https://github.com/NikolaT24/Parallax/actions/runs/50446168020/job/155653628052) reproduced these results.

| Policy                                 |   A |   B | Valid orders | Minimum reversed pairs |
| -------------------------------------- | --: | --: | ------------ | ---------------------: |
| Read each replica locally              |   1 |   0 | None         |                      1 |
| Forward the second read to the primary |   1 |   1 | W → A → B    |                      0 |

Run `npm run cluster` on a Linux development host with Docker, kind, kubectl, tar and Bash. The [cluster runner](lab/) creates a disposable cluster, checks both pods for restarts, collects the two histories and cleans up. [GitHub Actions](.github/workflows/ci.yml) runs the tests, builds the demo and repeats the experiment. One successful trace does not establish that the policy works for every failure or schedule.

## What the checker optimizes

The [checker](src/checker.ts) accepts up to twelve completed operations on one read/write register. Each operation has an invocation and a response on one timeline. If one call ends when another begins, the first precedes the second. An overlapping pair may take effect in either order if the observed values allow it.

In the telescope example, **B → W → A** explains both values. It reverses just one pair, **A → B**, because A finished before B began. The cycle rules out a cost of zero, so the minimum is **1**.

### How the checker finds the minimum

Let **S** be the set of calls still to place and **x** the current register value. The checker can choose any remaining write or any remaining read that returned **x**.

For each eligible call **i**, it adds two costs.

- **Now.** Let **P(i)** contain the calls that finished at or before the start of **i**. Choosing **i** next reverses one pair for each of those calls still in **S**. Their count is **|S ∩ P(i)|**.
- **Later.** Remove **i** from **S** and solve the smaller problem. The register value after the call, **v(i)**, is the new value for a write and **x** for a read.

The checker takes the smallest sum over all eligible choices and calls it **D(S, x)**.

> **D(S, x) = min [ |S ∩ P(i)| + D(S − {i}, v(i)) ]**

An empty set costs zero. If no order can explain the remaining reads, the cost is infinite. The checker stores **S** as a bit mask and caches each result by **(S, x)**.

For **n** calls, the worst-case bounds are **O(n² · 2ⁿ)** time and **O(n · 2ⁿ)** space.

### How to read the result

- **Zero** gives a witness that satisfies both time and values.
- **Positive** gives the fewest observed precedence pairs a value-compatible order must reverse. This is diagnostic evidence. It does not identify a faulty service or tell you how to edit the timestamps.
- **Null** means no order explains the reads, even with timing ignored. Try [a value nobody wrote](https://nikolatopalov.com/work/parallax/?start=3&mode=unwritten#experiment).

An [independent permutation oracle](tests/checker.test.mjs) compares the optimizer with exhaustive replay on 3,456 three-call cases and 256 seeded histories of four to seven calls. Separate HTTP tests cover malformed requests, overload, worker failure and clean shutdown. The browser uses the same TypeScript checker as the CLI.

## Give an AI assistant a falsifiable task

Run `node review.mjs prompt incident` to produce a synthetic question. Ask your assistant for one candidate order. Feed its JSON reply to `node review.mjs check incident` on standard input. The [review guide](docs/review.md) includes three sample hypotheses and instructions for independent verification. The checker performs no model calls. A rejected proposal rules out only that order.

The demo also creates a handoff note with the timeline, verdict, question for the next reviewer and a reproducible link. It leaves custom JSON out of the URL. The team still needs to decide whether the API promises atomic reads or allows stale replicas.

## License

© 2026 Nikola Topalov. [Personal Portfolio Review License](LICENSE).
