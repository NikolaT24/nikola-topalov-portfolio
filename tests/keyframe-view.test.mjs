import test from "node:test";
import assert from "node:assert/strict";
import { modes, readScenario, present, initial } from "../src/keyframe-view.ts";
import { keyframePage } from "../scripts/keyframe.mjs";
import auth from "../src/keyframe/auth-observed.json" with { type: "json" };
import record from "../src/keyframe/lab/observed.json" with { type: "json" };
import { workIndex } from "../scripts/exhibition.mjs";
import { localizedPage } from "../scripts/localization.mjs";

test("the project and its claims survive static generation in both languages", () => {
  for (const locale of ["en", "de"]) {
    const path = (locale === "en" ? "" : "/de") + "/work/keyframe/";
    const body = localizedPage(keyframePage(locale), "/work/keyframe/", locale);
    const home = localizedPage(workIndex(), "/", locale);
    const format = new Intl.NumberFormat(locale).format;
    assert.ok(home.includes('href="' + path + '#experiment"'));
    assert.ok(
      home
        .split('data-work-row="keyframe"')[1]
        .split("</article>")[0]
        .includes(format(4096)),
    );
    assert.ok(body.includes(format(3096)));
    const repository = "https://github.com/NikolaT24/Keyframe";
    assert.ok(body.includes('href="' + repository + '"'));
    assert.ok(body.includes('href="' + repository + '/tree/main/lab"'));
    assert.ok(body.includes("<var>v</var><sub>1</sub>"));
    assert.ok(body.includes("<var>v</var><sub>2</sub>"));
    assert.ok(!body.includes("tree/main/src/keyframe"));
    assert.ok(
      body.includes("/actions/runs/" + record.run + "/job/" + record.job),
    );
    assert.deepEqual(
      [...body.matchAll(/<td><span data-v="([12])">/g)]
        .map((m) => m[1])
        .join(""),
      "1111211122112222",
    );
    assert.deepEqual(
      record.observations.map((r) => r.seconds),
      [0, 65, 66, 70],
    );
    assert.ok(
      body.includes(locale === "en" ? "Pod C fails" : "Pod C scheitert"),
    );
  }
});

test("every scenario round trips, with the right number of outcomes, ticks and lagging readers", () => {
  for (const mode of modes)
    for (const rollout of [true, false])
      for (let cut = 0; cut <= 10; cut++) {
        const expected = { mode, cut, rollout };
        const parsed = readScenario(
          new URLSearchParams({
            mode,
            cut: String(cut),
            rollout: rollout ? "1" : "0",
          }),
        );
        assert.deepEqual(parsed, expected);
        for (const de of [true, false]) {
          const { report, stat, reason, limit, panels, bars } = present(
            parsed,
            de,
          );
          assert.doesNotMatch(
            stat + reason + limit + panels + bars,
            /NaN|undefined|null|Infinity/,
          );
          assert.equal((bars.match(/data-cut="true"/g) || []).length, 1);
          assert.equal((bars.match(/<i /g) || []).length, 11);
          assert.equal(panels.includes('data-pass="false"'), report.failed > 0);
          assert.equal(
            panels.includes('data-pass="true"'),
            report.failed < report.total,
          );
          assert.equal(
            (panels.match(/data-old="true"/g) || []).length,
            cut === 0 ? 3 : report.failed ? 1 : 0,
          );
        }
      }
});
test("missing and foreign fields are harmless, duplicate or malformed settings fail as a group", () => {
  const read = (q) => readScenario(new URLSearchParams(q));
  assert.deepEqual(read("utm=test"), initial);
  for (const q of [
    "mode=",
    "mode=__proto__",
    "mode=<script>",
    "mode=x&cut=7",
    "mode=poll&mode=poll",
    "cut=1&cut=10",
    "cut=04",
    "cut=3.0",
    "cut=1e1",
    "cut=1%0A",
    "cut=-1",
    "cut=11",
    "rollout=yes",
    "rollout=0&rollout=1",
  ])
    assert.equal(read(q), null, q);
});

test("the HTTP comparison reproduces both kind jobs independently of the model", () => {
  for (const [policy, failures] of [
    ["early", 5],
    ["deferred", 0],
  ]) {
    const report = auth[policy];
    assert.equal(report.mode, "kind");
    assert.equal(report.policy, policy);
    assert.ok(report.passed);
    assert.deepEqual(report.totals, { attempts: 24, failures, errors: 0 });
    const metrics = Object.values(report.metrics);
    assert.equal(metrics.length, 4);
    assert.equal(
      metrics.reduce((sum, m) => sum + m.failures, 0),
      failures,
    );
    for (const m of metrics) {
      assert.equal(m.attempts, 6);
      assert.equal(m.errors, 0);
      if (m.failures)
        assert.ok(Number.isInteger(m.recoveryMs) && m.recoveryMs > 0);
      else assert.equal(m.recoveryMs, null);
    }
  }
  for (const locale of ["en", "de"]) {
    const page = localizedPage(keyframePage(locale), "/work/keyframe/", locale);
    assert.ok(page.includes('href="#authentication"'));
    const summary = page.split('id="authentication"')[1].split("</section>")[0];
    assert.ok(summary.includes("/actions/runs/" + auth.run));
    assert.deepEqual(
      [...summary.matchAll(/<dd>(.*?)<\/dd>/g)].map((m) => m[1]),
      ["5 / 24", "0 / 24"],
    );
    for (const m of Object.values(auth.early.metrics)) {
      const ms =
        m.recoveryMs === null
          ? "—"
          : m.recoveryMs.toLocaleString(locale) + " ms";
      assert.ok(
        summary.includes("<td>" + m.failures + "</td><td>" + ms + "</td>"),
      );
    }
  }
});
