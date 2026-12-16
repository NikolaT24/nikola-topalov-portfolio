import test from "node:test";
import assert from "node:assert/strict";
import {
  initialList,
  initialTree,
  execute,
  linkTo,
  readRun,
  readValues,
} from "../src/structures/run.ts";
import { readLoop, onRepeatedLink } from "../src/structures/replay.ts";

test("the list accepts the minus sign from its own hint without relaxing bounds", () => {
  const values = readValues("−99, +99, −1, -3, 5, 5");
  assert.deepEqual(values, [-99, 99, -1, -3, 5, 5]);
  for (const invalid of ["−100", "9−9", "−0.5", "−", "1,,2", "−−2"])
    assert.equal(readValues(invalid), null);
});

test("the cost map and detector agree on all shared loops and reject ambiguous links", () => {
  for (let size = 3; size <= 9; size++) {
    for (let id = -1; id < size; id++) {
      const entry = id === -1 ? null : id;
      const query = `?nodes=${size}&join=${entry}`;
      assert.deepEqual(readLoop(query + "&ref=work&ref=projects"), {
        size,
        entry,
      });
      assert.equal(readLoop(query + "&nodes=3"), null);
      assert.equal(readLoop(query + "&join=null"), null);
    }
  }
  for (const invalid of [
    "?nodes=3",
    "?join=0",
    "?nodes=2&join=1",
    "?nodes=3&join=3",
    "?nodes=9&join=9",
    "?nodes=9&join=1e0",
    "?nodes=9&join=",
    "?nodes=9&join=-1",
  ])
    assert.equal(readLoop(invalid), null);
});

test("same-address replay runs only for an unmodified activation in this tab", (t) => {
  const href =
    "https://portfolio.test/de/engineering/structures/?nodes=8&join=0#cycle";
  globalThis.location = new URL(href);
  t.after(() => delete globalThis.location);
  const link = Object.assign(new EventTarget(), { href });
  let restored = 0;
  onRepeatedLink(link, () => restored++);
  function activate(options = {}) {
    const event = new Event("click", { cancelable: true });
    link.dispatchEvent(Object.assign(event, { button: 0 }, options));
    assert.equal(event.defaultPrevented, false);
  }
  activate();
  assert.equal(restored, 1);
  for (const key of ["ctrlKey", "metaKey", "shiftKey", "altKey"])
    activate({ [key]: true });
  activate({ button: 1 });
  link.href = href.replace("join=0", "join=4");
  activate();
  assert.equal(restored, 1);
});

test("every frame round-trips with the same input including empty lists and repeated keys", () => {
  const fixtures = [
    initialList,
    initialTree,
    { kind: "list", values: [] },
    { kind: "list", values: [-99, 0, 0, 3, 11, 99] },
    { kind: "tree", shape: "chain", op: "insert", key: -7 },
  ];
  for (const run of fixtures) {
    for (let step = 0; step < execute(run).length; step++) {
      const url = new URL(linkTo(run, step), "https://portfolio.test");
      assert.deepEqual(readRun(url.hash, url.search), { run, step });
    }
  }
});
test("referral parameters preserve the chosen trace and its step", () => {
  for (const run of [initialList, initialTree]) {
    const url = new URL(linkTo(run, 1), "https://portfolio.test");
    url.searchParams.set("trk", "featured-card");
    url.searchParams.append("utm_source", "linkedin");
    url.searchParams.append("utm_source", "reader");
    url.searchParams.set("other_referral_id", "x".repeat(256));
    assert.deepEqual(readRun(url.hash, url.search), { run, step: 1 });
    url.searchParams.append("step", "2");
    assert.equal(readRun(url.hash, url.search), null);
  }
  assert.equal(readRun("#list", "?utm_source=linkedin"), null);
});
test("shared traces validate typed inputs, query lengths, names, duplicates and step bounds", () => {
  for (const [hash, query] of [
    ["#list", "?values=a"],
    ["#list", "?values=" + "1".repeat(181)],
    ["#list", "?values=1,2,3,4,5,6,7"],
    ["#list", "?values=1&step=6"],
    ["#tree", "?key=100"],
    ["#tree", "?key="],
    ["#tree", "?key=5.1"],
    ["#tree", "?step=1e2"],
    ["#tree", "?shape=chain&shape=balanced"],
    ["#tree", "?op=remove"],
    ["#tree", "?values=1"],
    ["#", "?step=0"],
    ["#tree", "?step=-1"],
  ])
    assert.equal(readRun(hash, query), null, hash + query);
  assert.deepEqual(readRun("#tree", "?step=1"), { run: initialTree, step: 1 });
});
