# Nikola Topalov · Engineering portfolio

[Live portfolio](https://nikolatopalov.com/) · [Deutsch](https://nikolatopalov.com/de/) · [Résumé](https://nikolatopalov.com/resume/) · [Lebenslauf](https://nikolatopalov.com/de/resume/) · [Source downloads](https://nikolatopalov.com/files/) · [Build and tests](https://github.com/NikolaT24/nikola-topalov-portfolio/actions/workflows/ci.yml) · [License and reuse](#license-and-reuse)

[![Nikola Topalov, software engineering student at Sofia University](public/media/social-cover.jpg)](https://nikolatopalov.com/)

I build search engines and test distributed systems. My portfolio lets you [compare search results](https://nikolatopalov.com/work/paper-trail/#contracts), [inspect a C++ benchmark](https://nikolatopalov.com/work/eventy/#performance) and [replay a Kubernetes credential rotation](https://nikolatopalov.com/work/keyframe/#experiment) in English or German.

**Why is the invoice €49 too high?** The buyer ordered 12 units and the supplier billed 14 at €24.50 each. In [Paper Trail](https://nikolatopalov.com/work/paper-trail/#decision), add a credit note or remove the signed receipt. Watch which findings change and which documents still support them.

I built this portfolio around questions you can investigate yourself. Each experiment links the result on screen to the code behind it.

## Try an experiment

| Question | Live experiment | Implementation |
| --- | --- | --- |
| Can one sky appear in two different versions? | [Replay Parallax](https://nikolatopalov.com/work/parallax/#experiment) | [Exact checker](https://github.com/NikolaT24/Parallax/blob/main/src/checker.ts) · [Kubernetes run](https://github.com/NikolaT24/Parallax/actions/runs/50446168020/job/155653628052) |
| Can three updated files still leave a pod using the old credential? | [Replay Keyframe](https://nikolatopalov.com/work/keyframe/) | [TypeScript checker](https://github.com/NikolaT24/Keyframe/blob/main/model.ts) · [Docker and Kubernetes lab](https://github.com/NikolaT24/Keyframe/tree/main/lab) |
| Can a German query find evidence in English records? | [Replay the same search in both languages](https://nikolatopalov.com/work/paper-trail/?compare=delivery-after#translation) | [Retrieval and citations](src/evidence/model.ts) |
| What if the server saved an order but the reply never arrived? | [Retry the request](https://nikolatopalov.com/work/procurement-workbench/#lost-reply) | [SQLite transaction](scripts/lost-reply/sqlite.mjs) |
| Can two people both reserve the last seat? | [Change the order of operations](https://nikolatopalov.com/engineering/concurrency/) | [Scheduler](src/engineering/concurrency.ts) · [C++ thread test](public/downloads/seat-race.cpp) |
| When does a purchase count beat a trained model? | [Resize the customer shortlist](https://nikolatopalov.com/work/data-mining/) | [Holdout results](scripts/forecast-results.json) |
| Can rounding erase a left turn? | [Edit three points](https://nikolatopalov.com/engineering/precision/) | [Exact orientation test](src/engineering/precision.ts) |

## Five projects you can explore

**AccentMirror.** [Try the microphone](https://nikolatopalov.com/accentmirror/) or [open the full project](https://github.com/NikolaT24/AccentMirror). Read a question in English and switch between two versions of the same Bulgarian voice to hear how the pitch changes. The browser processes the audio locally and discards it when you clear the recording or leave the page.

[![Cyan and violet sound waves trace two profiles facing one another.](public/media/accentmirror.jpg)](https://nikolatopalov.com/accentmirror/)

**Parallax.** A sees a new star. B asks later and gets the old sky. Both reads overlap the same write, but none of the six possible orders explains the results. Move B’s start one tick earlier to touch A’s finish. The contradiction survives. Move it one more tick and exactly one order works, **B → W → A**. [Inspect the two-pod experiment](https://github.com/NikolaT24/Parallax/tree/main/lab) or [check an AI-proposed explanation](https://github.com/NikolaT24/Parallax/blob/main/docs/review.md).

**Keyframe.** At tick 4 in the [rotation model](https://github.com/NikolaT24/Keyframe), 3,096 of 4,096 polling schedules still have a stale reader. Compare two runs with identical file delivery, then change how pods read the Secret. The [kind experiment](https://github.com/NikolaT24/Keyframe/blob/main/lab/observed.json) records what one running container actually observed. Its elapsed seconds are independent of the model's ticks.

In [two more kind clusters](https://github.com/NikolaT24/Keyframe/actions/runs/53230031049), the readers sent real HTTP requests to a synthetic issuer. Retiring the old generation at projection caused five HTTP 401s in 24 attempts. Waiting until the new pod was ready caused none in 24. [Compare the measured recovery times](https://nikolatopalov.com/work/keyframe/#authentication) or [inspect the recorded results](src/keyframe/auth-observed.json).

**Search ranking.** On 7,665 held-out UK tender titles, BM25 ranked the correct record first 4,679 times. Reranking the top 20 candidates with gradient boosting raised that to 4,786. It recovered 126 matches and lost 19, a net gain of 107. The [evaluation](scripts/paper-trail/standalone/benchmark/README.md) and [raw results](scripts/paper-trail/standalone/benchmark/results.json) cover public procurement data. The invoice above is a separate fictional example.

**Invoice evidence.** I tested the same four-document limit on [32 new synthetic orders](https://nikolatopalov.com/work/paper-trail/#invoice-results). Reserving space for relevant order, invoice, credit and receipt records raised hybrid retrieval from 20 to 31 exact findings. It correctly abstained on all 12 unsupported questions. One answer needed five records. [Reproduce the comparison](https://github.com/NikolaT24/Paper-Trail/tree/main/invoice-benchmark) with `node invoice-benchmark/compare.mjs`.

**Computational geometry.** Run this from the repository root with Node.js 24.3 or later. These two commands need no packages.

```sh
node scripts/run-labs.mjs orient 0 0 134217728 134217727 268435457 268435455
node scripts/run-labs.mjs verify 42
```

The two floating-point products round to the same value. Their exact difference is **+1**, so the three points make a left turn. In the seeded check, ordinary arithmetic missed 1,318 of 23,817 cases. The filtered calculation agreed with an independent integer check on all 23,817.

![Use the sign of the determinant if its magnitude exceeds the error bound. Otherwise recompute with BigInt. Compare the result with an independent shoelace calculation and count matches or record mismatches.](public/media/orientation-check.png)

## Run locally

Use Node.js 24.3 or later. The local demo runs without API keys.

```sh
npm ci
npm run build
npm start
```

Open [localhost:4173](http://localhost:4173). Set `PORT` to change the port or `SITE_ORIGIN` before building to change the canonical URL. Use `npm run dev` while editing. It watches source files, styles, translations and templates, builds a fresh copy, then restarts the server. Refresh the browser to see the changes. A failed build leaves the last successful version available.

## How a request reaches the site

The build renders English and German HTML before any scripts run. TypeScript 7 checks the source, and esbuild bundles the browser code and Fetch API handler. The Node adapter runs the same handler locally.

The English homepage initially requests two JavaScript modules with a combined budget of 11 KiB compressed. The shared localization module is preloaded alongside the main entry. German pages also load their translated text. Search, the terminal and the interactive studies load on demand. Study links remain usable while their controls are loading.

![The evidence and order APIs return JSON. For pages and assets, rebuild the evidence for a saved comparison or decision, or look up the file, then serve the localized result.](public/media/request-routes.png)

## Verification

```sh
npm run check
npm test
npm run verify
npm run verify:downloads
npx playwright install --with-deps --only-shell chromium firefox webkit
npm run test:e2e
```

Run these commands after building. The download checks require Python 3.10 or later. The [workflow](.github/workflows/ci.yml) also runs the Java 17 and C++ checks and compares the case studies against pinned project revisions. Chromium runs the full suite at desktop, tablet and mobile widths. Firefox and mobile WebKit also check both languages, portrait controls, filtering, résumé previews, clipboard fallback and interrupted requests.

## License and reuse

**Copyright © 2026 Nikola Topalov. All rights reserved.** You may inspect and test this project privately to evaluate my work. The [Personal Portfolio Review License](LICENSE) permits only the temporary copies needed for that review. Please delete them when you finish.

Copying the code into another project, adapting it, publishing it or deploying your own version requires my prior written permission, even for noncommercial use. The [notice](NOTICE) lists third-party terms and explains the rights that remain in force for earlier releases.

## Engineering notes

<details>
<summary><strong>Architecture and deployment</strong></summary>

- `src/catalog.ts` holds the project catalogue and repositories. The routes in `src/atlas.ts` connect project concepts to individual experiments and evidence.
- `scripts/layout.mjs`, `home.mjs`, and `cases.mjs` produce semantic HTML at build time. Each case study has a permanent route. Page navigation and contact links use native anchors.
- `src/domain.ts` implements line intersection, atomic seat reservation, central projection, expected records, and a deterministic clustering experiment. These functions have no DOM dependency.
- The Mathematics section includes a perspective study in two views. A native slider or horizontal drag tilts a calibration sheet. The CSS transform and the plan drawing share the camera depth and rotation defined in `src/camera.ts`. Lengths are measured in print half-widths. The separate torus experiment uses depth bands to bound the number of SVG nodes when a visitor moves a control.
- The home, case study and engineering pages have separate module entry points. Their controls attach as part of the document’s module load. The Möbius renderer, palette, terminal and background verification worker load on demand. All dynamic user-facing data is inserted as text; only fixed or numeric drawing instructions become SVG markup.
- `server/workbench.ts` is the independent procurement API. It validates a bounded request body, compares integer amounts, and returns structured HTTP responses. The fictional order is immutable. No SAP account, credentials, or customer data are involved.
- `server/static.ts` handles content types, conditional GETs, HEAD, attachments, canonical URLs, and real 404 responses. `scripts/build.mjs` bundles the assets and request handlers into one self-contained standard Worker ES module.
- `e2e/` contains keyboard, API, accessibility, and responsive browser tests. The production runtime has no third-party JavaScript dependencies. Browser code and CSS use content-versioned URLs. Each deployment fingerprints the complete module graph. Assets use immutable caching at their matching URL and redirect stale versions to the current graph.

### Deployment and portable source

The build emits `dist/server/index.js`, which default-exports a standard Fetch API handler. The Node adapter in `scripts/serve.mjs` runs the same artifact locally. The bundle includes its own assets so a separate CDN or database is optional. The managed hosting manifest is checkout-specific and intentionally omitted from the portable download.

[Download the portfolio source](https://nikolatopalov.com/downloads/nikola-topalov-portfolio-source.zip). The independently runnable procurement project is available at `/downloads/procurement-workbench.zip`. The build creates both archives from checked-in sources. Source archives do not include dependency installations, Git history, or deployment identity.

</details>
<details>
<summary><strong>Paper Trail, invoice reconciliation and retries</strong></summary>

### Paper Trail

- [Award retrieval](https://nikolatopalov.com/work/paper-trail/#contracts) compares BM25 and gradient-boosted reranking on 7,665 held-out tender titles. Four examples link to the original UK public records. The [reproduction guide](https://github.com/NikolaT24/Paper-Trail/tree/main/benchmark) uses the same Python and JSON files as the portfolio download. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

- [Reference rules](https://nikolatopalov.com/work/paper-trail/#reference-check) compare the Peppol order reference rule with a German buyer reference requirement. The portfolio verifies that its TypeScript example agrees with the standalone Python XML test on 24 synthetic fragments. Running `npm run verify:downloads` requires Python 3.10+ and Node.js.
- [Citation checks](https://nikolatopalov.com/work/paper-trail/#citation-check) run three example responses through the same validator as the optional model client. The local `investigate` workflow limits a language model to one read-only retrieval call. Its HTTP test doubles exercise the tool protocol separately from the twelve retrieval tests.

Open [Paper Trail](https://nikolatopalov.com/work/paper-trail/) to replay a fictional dispute against the records available at two points in time. The ledger contains an invoice, an order, dispatch and correspondence records, and two receipts for different orders. The initial result, source excerpts, prompt and evaluation are present in the server-rendered page in both languages. The controls submit each replay to the public REST service.

[Compare searches](https://nikolatopalov.com/work/paper-trail/#translation) runs three paired English and German questions against the same English documents. Two cutoffs and two retrieval methods give 24 runs. These are separate from the 12-case accuracy check. The initial comparison is generated from the search model at build time. Selecting a result replays the original question through the API. The query stays in its original language and the explanation follows the reading language.

- `src/evidence/model.ts` defines the corpus, the hand-built multilingual concept vectors, the TF-IDF ranking and the evidence required for each supported question. Both methods expand recognized delivery and price questions with English procurement terms before scoring. Only the hybrid ranking uses concept similarity. The public finding is deterministic. The prompt contains only retrieved records from the selected snapshot.
- `server/evidence.ts` accepts a JSON query at `POST /api/v1/evidence/retrieve`. `GET /api/v1/evidence/evaluation` compares the two methods on the same twelve labeled cases. The benchmark reports exact decision/citation agreement and supporting documents retrieved at rank three.
- The [portable project guide](https://github.com/NikolaT24/Paper-Trail/blob/main/docs/guide.md) explains how to rebuild the SQLite index, query the local REST service and optionally run a model on the retrieved evidence. The standalone kit at `/downloads/paper-trail.zip` contains the interactive decision explorer, API, runner, tests and a continuous-integration workflow. The full portfolio download also includes the search interface used on the website.

### The lost reply

Open [The lost reply](https://nikolatopalov.com/work/procurement-workbench/#lost-reply) to investigate an ambiguous timeout. The client submits an order for 12 units and receives no acknowledgement. Replaying a request with and without an idempotency key shows how a missing response can duplicate a committed order. Compare a timeout before the write, or reuse the same key with a changed quantity. The live browser study runs on a local state model. A separate [SQLite runner](scripts/lost-reply/README.md) reproduces the outcomes across database connections, using an atomic transaction for the order and key. Both implementations and their tests ship in `/downloads/lost-reply.zip`.

### Procurement API

The invoice review and developer console send requests to the same API. The review displays each field discrepancy and its effect on the line total, generates a handoff note and can load the exact submitted invoice in the console. Editing an input invalidates the last result and cancels any in-flight check. The downloadable workbench includes both views. It also includes the offline Java Swing inspector. From the extracted workbench directory, run `java InvoiceReview.java` with JDK 17 or later. A Swing table model holds the order and invoice fields, and a view filter shows the differences. The Java source can also be opened or downloaded directly from the desktop-client section of the case study.

| Method | Route | Meaning |
| --- | --- | --- |
| GET or HEAD | /api/v1/orders | Reference order collection |
| GET or HEAD | /api/v1/orders/PO-1042 | One fictional purchase order |
| POST | /api/v1/reconcile | Compare one submitted invoice against its reference order |

A match returns HTTP 200. Conflicting fields return 409 with expected and received values. Invalid field types return 422, unknown orders return 404, and malformed JSON returns 400. Content types and the 8 KiB body limit are checked before reconciliation.

```sh
curl -X POST http://localhost:4173/api/v1/reconcile \
  -H 'Content-Type: application/json' \
  -d '{"orderId":"PO-1042","sku":"OPT-30","quantity":14,"unitCents":2450,"currency":"EUR"}'
```

</details>
<details>
<summary><strong>Accessibility, browser testing and media</strong></summary>

The download check extracts each Node project into its own temporary directory and runs its tests. It also installs, type-checks and rebuilds the full portfolio from the public source ZIP. GitHub Actions runs these checks on pushes and pull requests. The browser suite covers desktop, tablet, and Android-width layouts, and checks the homepage and all case studies with axe. Set `TEST_BASE_URL` to run the browser suite against an existing authorized preview. Set `TEST_IN_PROCESS=1` to exercise the exact built Worker through an isolated Playwright request adapter without starting a local HTTP server.

Open **Perspective in two views** in Mathematics and use the arrow keys, Home or End on the tilt slider. Level the print to restore the initial projection. The shareable fragment `/#print-construction` opens the derivation even with JavaScript disabled. The optional Möbius study also supports Page Up/Down. Use Ctrl+K or Command+K for the palette. The terminal supports command history, navigation, algebraic line intersection, and an HTTP order lookup. Dialogs support Escape and return focus. Primary navigation, text, source links, PDF downloads, and contact remain usable with JavaScript disabled. Reduced-motion preferences disable transitions and smooth scrolling. Authored LaTeX in formulas and proofs is compiled to semantic MathML by KaTeX at build time. The original expression is retained in each TeX annotation. A self-hosted subset of Latin Modern Math supplies the glyphs and OpenType layout metrics. To regenerate the checked-in font, run `python3 scripts/math-font.py /path/to/latinmodern-math.otf` with FontTools and Brotli installed.

### Project sources and design references

- [Paper Trail](https://github.com/NikolaT24/Paper-Trail), Geometry Engine, Eventy and Data Mining link directly to their GitHub repositories. The [Paper Trail download](https://nikolatopalov.com/downloads/paper-trail.zip) includes the UK search benchmark, demo, local server, SQLite CLI, technical guide and tests. [Procurement Workbench](https://nikolatopalov.com/downloads/procurement-workbench.zip) is available as a separate source download.
- [Brittany Chiang](https://brittanychiang.com/), [Bruno Simon](https://bruno-simon.com/), and [Rauno Freiberg](https://rauno.me/) were reviewed for project navigation, playable work, and interaction design. All visual compositions and mathematical instruments here were built for this portfolio.
- The project's accessible headings and evidence-first case studies draw on NN/g's [scanning research](https://www.nngroup.com/articles/layer-cake-pattern-scanning/) and [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/). Outcome summaries sit beside runnable examples. The site collects no visitor analytics and makes no conversion claims.

### Media and editing

The portrait uses a waist-up, folded-arms edit at three resolutions. Activating the cover photograph opens the largest image at its native aspect ratio. Without JavaScript, the same link opens the image directly. The optional Mathematics study on the Möbius strip and its stills share the same software rasterizer in `src/strip.ts`. Running `node scripts/print-poster.mjs` with Pillow installed regenerates both responsive WebPs. The four case-study prints come from `scripts/project-covers.mjs` and use the case studies’ geometry, seating, order and clustering inputs. Each case study links directly to its demo, available measurements and architecture.

On large screens, the pinned illustration follows the project being read. Keyboard focus, pointer movement and filters can also select a project. On phones and touch layouts, the curves behind the portrait stay still as you scroll and each project opens with a full-width diagram. The portrait slider spans the full photograph and reuses a single pixel buffer while you drag. The project heading and filters follow a curved horizon that moves with the scroll position in browsers with view timelines. `src/reading.ts` caches row and date positions and skips animation frames above the experience timeline on these layouts. The browser handles navigation and scroll restoration. Reduced motion keeps the artwork still and leaves manual selection available.

The typefaces are self-hosted Inter, Instrument Serif Italic, and IBM Plex Mono. Their original licenses are served under `/licenses/`. The [English résumé](public/downloads/Nikola-Topalov-Resume.pdf) and [German Lebenslauf](public/downloads/Nikola-Topalov-Resume-de.pdf) use embedded Inter and Instrument Serif fonts. Both one-page PDFs are checked in. Their vector previews share the PDFs’ link locations. The preview generator checks all 14 links in each edition before writing the browser overlays.

The social cards use the homepage portrait, type and orbital artwork. To regenerate both after installing the résumé dependencies, run `npm install --no-save --package-lock=false @napi-rs/canvas@0.1.80` and `node scripts/social-card.mjs`. The normal build uses the checked-in JPEGs and needs no canvas package.

The monochrome brand marks in `public/media/icons/` come from [Simple Icons](https://github.com/simple-icons/simple-icons). C++, GitHub, Gmail, Python, SQLite and TypeScript use version 13.21.0, LinkedIn uses 9.21.0, and Java uses 5.24.0. Simple Icons publishes the vector collection under [CC0 1.0](https://github.com/simple-icons/simple-icons/blob/13.21.0/LICENSE.md). The brand names and marks belong to their respective owners.

The gallery captions live in `scripts/exhibition.mjs`. Its vector illustrations come from `scripts/project-covers.mjs`, which uses the order, booking and repeat-purchase results.

To change biography, contact details, or case-study copy, edit `src/catalog.ts`, `scripts/home.mjs`, and the résumé source as applicable. The shared screen palette is in `public/chromatic.css`. The hero and portrait controls use `public/recruiter-cover.css` and `public/about-reveal.css`. The responsive photograph and projection instrument markup are in `scripts/camera-plate.mjs`. The biography, native disclosure and range control are in `scripts/about-reveal.mjs`, with translations in `i18n/home.json`. The portrait renderer in `src/about-reveal.ts` samples the existing image on demand and supports reduced motion and a canvas-free fallback. The calibration target is `public/media/calibration-sheet.svg`. The projection instrument styles are in `public/portrait.css`.

</details>
<details>
<summary><strong>Concurrency, data structures and precision</strong></summary>

The engineering bench previews three experiments. The concurrency and precision labs share their TypeScript domain code with a terminal and a standalone CLI. Each has a permalink for the current inputs.

- **Data structures** compares Floyd and Brent on the same linked-list topology, counting actual successor reads. Pick one of 42 cyclic lists in the cost map or disconnect the tail in the trace viewer. The persistent seat index supports branching reservations, occupancy queries and node-identity comparisons between snapshots. Reversal and binary-search traces remain available below the two experiments. The verification kit includes the models, their independent reference checks and the native C++ foundations.

- **Concurrency** enumerates every read-before-commit interleaving for two through four contenders. The C++20 harness independently forces the conflicting order on real threads and checks the one-confirmation invariant. Run `npm run test:native` with a C++20 compiler and pthreads.
- **Precision** compares ordinary binary64 with a certified filter and bounded-integer BigInt fallback. The verification suite combines exhaustive lattice triples, seeded wide coordinates and deliberately near-collinear samples. An independent shoelace expression supplies the oracle.
- The verifier uses a module worker when available. Pre-rendered example results are available without scripting. The complete technical model, limits and reproduction commands are in [the experiments guide](scripts/engineering-labs.md).

</details>
<details>
<summary><strong>Project results and benchmark commands</strong></summary>

- **Geometry Engine.** [Try the plot](https://nikolatopalov.com/work/geometry-engine/#hull-plot) or [download the Java project](https://nikolatopalov.com/downloads/geometry-engine.zip). From the folder with `pom.xml`, run `mvn clean verify` and `java -jar target/geometry-lab-1.0.0.jar --gui`. The Java Swing canvas and browser demo start with the same eight points. Clear the grid with **Remove all points** or restore the example with **Reset points**. The site packages the same Java sources and tests as [Geometry Lab](https://github.com/NikolaT24/Geometry-Java-Project/tree/e1e478babdb087ef7468646e32f817cb5d1ef137).
- **Eventy.** The C++ harness checks that an occupied seat invalidates an entire reservation. The benchmark below compares the original and revised implementations on the same batches.
- **Data Mining.** The [repeat-purchase study](https://github.com/NikolaT24/Data-Mining/tree/main/repurchase) uses 541,909 invoice lines and a time-based holdout. The ten interactive queue sizes in the portfolio use its published aggregate results. A separate Python runner evaluates a logistic classifier on five folds of the synthetic training set. It reports mean ROC AUC of 0.89178 and mean F1 of 0.55915. The script includes the command to reproduce the run.

### Eventy

The [Eventy benchmark](public/downloads/eventy-batch-benchmark.cpp) compares the original seat scan at `c19300c` with the sorted search at `178c0c8`. From the portfolio root, use Git and a C++23 compiler to build the same harness against both revisions. If you downloaded only the harness, set `bench` to its absolute path.

```sh
bench="$PWD/public/downloads/eventy-batch-benchmark.cpp"
work=$(mktemp -d)
git clone --no-checkout https://github.com/NikolaT24/Eventy_OOP_Practicum.git "$work/current"
git -C "$work/current" checkout --detach 178c0c87e8ff6dc8196c158a21378819b18b4f1c
git -C "$work/current" worktree add --detach "$work/original" c19300ca428d4995d5a296d6e24d6c28bbc8efba
for version in original current
do
  src="$work/$version"
  "${CXX:-c++}" -std=c++23 -O2 -I"$src/include" "$bench" \
    "$src/src/SeatingPlan.cpp" "$src/src/Utils.cpp" "$src/src/EventyException.cpp" \
    -o "$work/benchmark-$version"
done
for run in 1 2 3
do
  printf 'Original %s ' "$run"
  "$work/benchmark-original"
  printf 'Current %s ' "$run"
  "$work/benchmark-current"
done
```

The harness checks accepted requests, rejections, sold counts and reservation order on 2,000 seeded batches per implementation. The [published results](public/downloads/eventy-batch-results.json) report the median of three process medians, with eleven timed samples per process. Absolute times depend on the machine. To run the project's own tests and verify the downloadable C++ files as well, run `bash tests/native/check-eventy.sh "$work/current" "$work/original"` from the portfolio root with Make installed.

### Data Mining

Run these commands from the portfolio root with Git and uv. Both scripts specify Python 3.12 and the package versions they use. The first run of the classifier is standalone. The second runs the same five training folds with the GitHub implementation.

```sh
work=$(mktemp -d)
git clone --no-checkout https://github.com/NikolaT24/Data-Mining.git "$work/mining"
git -C "$work/mining" checkout --detach 9a23410c9b69ca4230e38e04f454ba54c6fc6a2c
suite="$work/mining/Practicum/Final-Project/mega-data-mining-suite.py"
uv run --script public/downloads/mining-baseline.py
uv run --script public/downloads/mining-baseline.py "$suite"
uv run --script public/downloads/mining-clustering-check.py "$suite"
```

The clustering check uses a separate 101-point fixture. It verifies that the suite selects a DBSCAN radius of 3.5 and that both the returned labels and the saved CSV match an independent fit at that radius.

</details>
<details>
<summary><strong>English and German editions</strong></summary>

English uses the original URLs. German uses the same page paths under `/de/`. Older `/bg/` page links redirect to their English equivalents. The language menu offers English and German links to equivalent pages and retains the current query and fragment when JavaScript is available. The Worker serves each translation, including its language, canonical URL, alternate links and social metadata, in the initial HTML. Visitors can read and navigate the translated pages without JavaScript.

Bilingual editorial catalogs live in `i18n/`. The first and third columns supply English and German respectively. The middle column is unused. For computed labels, the first field may be an object with an anchored regular expression. Static pages and interactive updates use the same translation rules in `src/language.ts`. Preserve code, input values, math and raw API responses when adding translations. The localized résumé PDFs and social cards live in `public/downloads/` and `public/media/`.

To regenerate both résumés after `npm ci`, install ReportLab 4, FontTools, Brotli and PyMuPDF in a Python environment. Both PDFs use the project list in `scripts/resume.py`. The PDFs and web pages share the work history in `scripts/resume-positions.json`. Keep the German translations in `i18n/resume.json` in sync.

```sh
python3 -B scripts/resume.py public/downloads/Nikola-Topalov-Resume.pdf
python3 -B scripts/resume_localized.py
python3 -B scripts/resume-preview.py
npm run build
npm run verify
```

The preview generator reads the link rectangles from each PDF. Verification compares the project links in the text, PDF and preview in each language.

Run `npm run build` and `npm run verify` to check the published routes and assets. The browser regression suite includes language switching, deep links, translated command search and PDF downloads.

</details>

## Speech demo sources

The guided example uses [AccentMirror's browser DSP](https://github.com/NikolaT24/AccentMirror/tree/b0420fa1deeffb0d1801f99fa4f149acae371457/dist) and the reference index at that revision. The two MP3s are the synthetic fourth prompt and its Light rendering encoded at 96 kb/s. The timing file selects that prompt's word and output boundaries. The full neural models remain in the upstream repository. See the [audio and model credits](https://github.com/NikolaT24/AccentMirror/blob/main/dist/credits/index.html), including the Piper VCTK voices, derived from [CSTR VCTK Corpus v0.92](https://doi.org/10.7488/ds/2645) by Junichi Yamagishi, Christophe Veaux and Kirsten MacDonald, University of Edinburgh (2019), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
