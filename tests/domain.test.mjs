import { casePage } from "../scripts/cases.mjs";
import { accentMirrorPage } from "../scripts/accentmirror.mjs";
import { home } from "../scripts/home.mjs";
import { evidencePage } from "../scripts/evidence-page.mjs";
import { engineeringPages } from "../scripts/engineering.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  intersect,
  reserve,
  homogeneousProjection,
  expectedRecords,
  seededCloud,
  classify,
  clusterStep,
  initialCentres,
  clusterError,
} from "../src/domain.ts";
import { orbitPaths } from "../src/orbits.ts";
import { projectPath, projects } from "../src/catalog.ts";
import { stations, routes, stationIds, routesFor } from "../src/atlas.ts";
import { readFile } from "node:fs/promises";
const close = (a, b) =>
  assert.ok(Math.abs(a - b) < 1e-8, `${a} differs from ${b}`);
const axis = { a: 1, b: 0, c: -2 };
test("two lines meet at the common solution, in either order", () => {
  const other = { a: 1, b: 1, c: -5 };
  for (const [u, v] of [
    [axis, other],
    [other, axis],
  ]) {
    const r = intersect(u, v);
    assert.equal(r.kind, "point");
    close(r.point.x, 2);
    close(r.point.y, 3);
  }
});
test("static case studies show the same default geometry and bookings as the live demos", () => {
  const pageFor = (id) =>
    casePage(projects.find((project) => project.id === id));
  const geometry = pageFor("geometry-engine");
  assert.match(geometry, /Unique intersection · \(0\.667, 1\.333\)/);
  assert.match(geometry, /<circle cx="266" cy="88" r="6\.8"/);
  assert.match(geometry, /8 points · 6 hull vertices · area 45\.00/);
  const eventy = pageFor("eventy");
  assert.deepEqual(
    [...eventy.matchAll(/class="seat booked" data-seat="([A-D][1-6])"/g)].map(
      (match) => match[1],
    ),
    ["C3", "C4"],
  );
});

test("exact determinants identify scaled parallel and coincident lines", () => {
  assert.equal(intersect(axis, { a: -3, b: 0, c: 6 }).kind, "coincident");
  assert.equal(intersect(axis, { a: 1e-12, b: 0, c: -3e-12 }).kind, "parallel");
});
test("nearly parallel lines remain distinct even when the binary64 determinant rounds to zero", () => {
  const n = 2 ** 27;
  assert.equal(n * n - (n - 1) * (n + 1), 0);
  assert.deepEqual(
    intersect({ a: n, b: n - 1, c: -1 }, { a: n + 1, b: n, c: -1 }),
    {
      kind: "point",
      point: { x: 1, y: -1 },
    },
  );
  assert.deepEqual(intersect({ a: 0, b: 1, c: 0 }, { a: 1e-11, b: 1, c: -1 }), {
    kind: "point",
    point: { x: 1e11, y: 0 },
  });
  assert.equal(
    intersect({ a: 1, b: 0, c: 0 }, { a: 1, b: 0, c: 1e-10 }).kind,
    "parallel",
  );
});

test("extreme coefficients avoid intermediate overflow and underflow", () => {
  for (const q of [Number.MIN_VALUE, Number.MAX_VALUE]) {
    const first = { a: q, b: q, c: -q };
    assert.deepEqual(intersect(first, { a: q, b: -q, c: 0 }), {
      kind: "point",
      point: { x: 0.5, y: 0.5 },
    });
    assert.equal(intersect(first, { a: -q, b: -q, c: q }).kind, "coincident");
  }
  const horizontal = { a: 0, b: 1, c: 0 };
  const atX = (a, c) => intersect(horizontal, { a, b: 0, c });
  assert.equal(atX(1, -Number.MAX_VALUE).point.x, Number.MAX_VALUE);
  assert.equal(atX(1, -Number.MIN_VALUE).point.x, Number.MIN_VALUE);
  assert.equal(atX(2, -3 * Number.MIN_VALUE).point.x, 2 * Number.MIN_VALUE);
  assert.equal(atX(2, -5 * Number.MIN_VALUE).point.x, 2 * Number.MIN_VALUE);
  assert.throws(() => atX(Number.MIN_VALUE, -1), /coordinate is outside/);
  assert.throws(() => atX(2, -Number.MIN_VALUE), /coordinate is outside/);
});

test("zero normal and nonfinite coefficients are invalid", () => {
  for (const bad of [
    { a: 0, b: 0, c: 1 },
    { a: 1, b: 1, c: Infinity },
  ])
    assert.throws(() => intersect(axis, bad), RangeError);
});
test("reservation commits all requested seats in a fresh set", () => {
  const old = new Set(["C3"]);
  const r = reserve(4, 6, old, ["A1", "B2"]);
  assert.ok(r.ok);
  assert.deepEqual([...r.occupied], ["C3", "A1", "B2"]);
  assert.deepEqual([...old], ["C3"]);
});
for (const [reason, seats] of [
  ["duplicate", ["A1", "A1"]],
  ["taken", ["A2", "C3"]],
  ["column", ["A7"]],
  ["row", ["E1"]],
  ["zero", ["A0"]],
  ["empty", []],
]) {
  test("reservation rejection is atomic: " + reason, () => {
    const old = new Set(["C3"]);
    assert.equal(reserve(4, 6, old, seats).ok, false);
    assert.deepEqual([...old], ["C3"]);
  });
}
test("homogeneous projection is invariant on a ray", () => {
  assert.deepEqual(homogeneousProjection(2, 4, 8, 2), { x: 0.5, y: 1 });
  assert.deepEqual(homogeneousProjection(4, 8, 16, 2), { x: 0.5, y: 1 });
  assert.equal(homogeneousProjection(2, 4, 0, 2), null);
});
test("simultaneous records reduce to the harmonic case in dimension one", () => {
  close(expectedRecords(4, 1), 25 / 12);
  close(expectedRecords(2, 3), 1.125);
  assert.ok(expectedRecords(20, 1) > expectedRecords(20, 3));
});
test("record counts accept zero draws and reject undefined sample spaces", () => {
  assert.equal(expectedRecords(0, 3), 0);
  for (const [draws, dimensions] of [
    [-1, 2],
    [1.5, 2],
    [Infinity, 2],
    [3, 0],
    [3, 1.5],
  ])
    assert.throws(() => expectedRecords(draws, dimensions), RangeError);
});
test("nearest-centroid assignment requires a candidate for each observation", () => {
  assert.deepEqual(classify([], []), []);
  const points = [{ x: 2, y: 1 }];
  for (const run of [classify, clusterStep, clusterError])
    assert.throws(() => run(points, []), /at least one centroid/i);
});
test("Lloyd iterations decrease squared error and converge on the deterministic sample", () => {
  const points = seededCloud();
  assert.equal(points.length, 90);
  assert.deepEqual(points, seededCloud());
  let c = initialCentres(),
    prev = clusterError(points, c),
    stable = false;
  for (let i = 0; i < 30; i++) {
    const next = clusterStep(points, c),
      error = clusterError(points, next);
    assert.ok(error <= prev + 1e-8);
    if (Math.abs(error - prev) < 1e-7) {
      stable = true;
      break;
    }
    c = next;
    prev = error;
  }
  assert.ok(stable);
});
test("an empty cluster keeps its last centroid", () => {
  assert.deepEqual(
    clusterStep(
      [{ x: 0, y: 0 }],
      [
        { x: 0, y: 0 },
        { x: 99, y: 99 },
      ],
    )[1],
    { x: 99, y: 99 },
  );
});
test("the orbital portrait produces two finite, distinct depth layers", () => {
  for (const angle of [-90, 18, 90]) {
    const p = orbitPaths(angle);
    for (const layer of Object.values(p)) {
      assert.match(layer, /<path/);
      assert.doesNotMatch(layer, /NaN|Infinity/);
    }
    assert.notEqual(p.back, p.front);
  }
  assert.notDeepEqual(orbitPaths(-20), orbitPaths(20));
});
test("all project and knowledge graph destinations exist", async () => {
  const destinations = new Map(
    projects.map((p) => ["/work/" + p.id + "/", casePage(p)]),
  );
  assert.equal(destinations.size, projects.length);
  destinations.set("/work/paper-trail/", evidencePage());
  destinations.set(projectPath("accentmirror"), accentMirrorPage());
  destinations.set("/", home());
  for (const [path, markup] of engineeringPages())
    destinations.set(path, markup);
  const sourceFiles = new Map([
    ["/source/structures.ts", "../src/structures/model.ts"],
    ["/source/InvoiceReview.java", "../public/downloads/InvoiceReview.java"],
  ]);
  for (const concept of Object.values(stations)) {
    const sourceFile = sourceFiles.get(concept.href);
    if (sourceFile) {
      assert.ok(
        (await readFile(new URL(sourceFile, import.meta.url))).length > 0,
      );
      continue;
    }
    const url = new URL(concept.href, "https://portfolio.test");
    const path = url.pathname,
      fragment = url.hash.slice(1);
    const markup = destinations.get(path);
    assert.ok(markup, path);
    if (fragment)
      assert.ok(markup.includes('id="' + fragment + '"'), concept.href);
  }
  const markup = destinations.get("/");
  assert.equal(new Set(routes.map((route) => route.id)).size, routes.length);
  for (const id of stationIds) {
    assert.ok(routesFor(id).length > 0, "Disconnected station: " + id);
    assert.ok(markup.includes('data-concept="' + id + '"'));
    assert.ok(stations[id].detail.length > 0 && stations[id].link.length > 0);
  }
  for (const route of routes) {
    assert.ok(route.stops.includes(route.initial));
    assert.equal(new Set(route.stops).size, route.stops.length);
    assert.ok(markup.includes('data-track="' + route.id + '"'));
    for (let i = 1; i < route.stops.length; i++) {
      const previous = stations[route.stops[i - 1]];
      const next = stations[route.stops[i]];
      assert.ok(next.x > previous.x, "Routes read left to right: " + route.id);
    }
  }
});

import { convexHull, hullArea } from "../src/hull.ts";
test("monotone chain rejects duplicate and interior points", () => {
  const p = [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 2 },
    { x: 0, y: 2 },
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ];
  const hull = convexHull(p);
  assert.equal(hull.length, 4);
  assert.equal(hullArea(hull), 4);
  assert.equal(p.length, 6);
});
test("collinear and empty inputs have zero hull area", () => {
  const hull = convexHull([
    { x: 1, y: 1 },
    { x: 0, y: 0 },
    { x: 2, y: 2 },
  ]);
  assert.equal(hull.length, 2);
  assert.equal(hullArea(hull), 0);
  assert.deepEqual(convexHull([]), []);
  assert.equal(hullArea([]), 0);
});
