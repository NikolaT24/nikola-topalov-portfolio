import test from "node:test";
import assert from "node:assert/strict";
import { studyLink } from "../src/engineering/home-client.ts";
import { wholeInput } from "../src/whole-input.ts";
import { experimentLink } from "../src/engineering/experiment-link.ts";
import { runCheck } from "../src/engineering/run-check.ts";
import { evaluateJob } from "../src/engineering/jobs.ts";
import { localizedPath } from "../src/language.ts";

test("bench links reproduce the selected fixture in each language", () => {
  for (const language of ["en", "de"]) {
    const prefix = language === "en" ? "" : "/de";
    const target = (study, choice) =>
      localizedPath(studyLink(study, choice), language);
    assert.equal(target("race", 0), prefix + "/engineering/concurrency/");
    assert.equal(
      target("race", 1),
      prefix + "/engineering/concurrency/?policy=cas",
    );
    assert.equal(target("precision", 0), prefix + "/engineering/precision/");
    assert.equal(
      target("precision", 1),
      prefix + "/engineering/precision/?points=0,0,4,1,1,3",
    );
    assert.equal(
      target("structures", 0),
      prefix + "/engineering/structures/#cycle",
    );
    assert.equal(
      target("structures", 1),
      prefix + "/engineering/structures/#versions",
    );
  }
});

test("numeric controls accept exact integers and reject fractions rounded away by binary64", () => {
  const seed = (raw) => wholeInput(raw, 0, 0xffffffff);
  for (const [raw, value] of [
    ["17.0", 17],
    ["1e3", 1000],
    [".4e1", 4],
    ["10e-1", 1],
    ["-0", 0],
    ["4294967295", 0xffffffff],
  ]) {
    assert.equal(seed(raw), value);
    assert.equal(seed(String(seed(raw))), value);
  }
  for (const raw of [
    "",
    " ",
    "0x2a",
    "1.5",
    "-1",
    "1e-999",
    "42.000000000000000001",
    "4294967295.0000001",
    "4294967296",
  ])
    assert.equal(seed(raw), null, raw);
  assert.equal(wholeInput("-1e9", -1e9, 1e9), -1e9);
  assert.equal(wholeInput("-1000000000.00000001", -1e9, 1e9), null);
});

test("updates keep the fragment and incoming tags out of the clean permalink", (t) => {
  const initial =
    "https://portfolio.test/de/engineering/concurrency/?source=profile&step=1#main";
  const anchor = {};
  globalThis.location = new URL(initial);
  globalThis.history = {
    replaceState(_state, _title, url) {
      globalThis.location = url;
    },
  };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.history;
  });
  const params = { clients: "4", policy: "cas", order: "reverse", step: "7" };
  experimentLink(anchor, params, false);
  assert.equal(location.href, initial);
  experimentLink(anchor, params, true);
  assert.equal(location.searchParams.get("source"), "profile");
  assert.equal(location.hash, "#main");
  for (const [name, value] of Object.entries(params))
    assert.equal(location.searchParams.get(name), value);
  assert.equal(
    anchor.href,
    "https://portfolio.test/de/engineering/concurrency/?clients=4&policy=cas&order=reverse&step=7",
  );
});

test("a worker that never answers falls back to the same local check exactly once", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const previous = globalThis.Worker;
  let terminations = 0;
  globalThis.Worker = class {
    postMessage() {}
    terminate() {
      terminations++;
    }
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker;
    else globalThis.Worker = previous;
  });
  const job = { kind: "schedules", clients: 4 };
  const pending = runCheck(job);
  t.mock.timers.tick(5000);
  t.mock.timers.tick(1);
  assert.deepEqual(await pending, evaluateJob(job));
  assert.equal(terminations, 1);
});
