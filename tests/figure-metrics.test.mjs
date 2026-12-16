import test from "node:test";
import { phrases } from "../scripts/localization.mjs";
import { makeTranslator } from "../src/language.ts";
import assert from "node:assert/strict";
import { convexHull, hullArea, hullReadout } from "../src/hull.ts";
import { cloudPlot, linePlot, recordChart, torus } from "../src/figures.ts";
import { clusterStep, initialCentres, seededCloud } from "../src/domain.ts";

test("the nearest visible centroid always has the point’s assigned color", () => {
  const points = seededCloud();
  let centres = initialCentres();
  for (let iteration = 0; iteration < 8; iteration++) {
    const svg = cloudPlot(points, centres);
    const plotted = Array.from(
      svg.matchAll(
        /<circle cx="([\d.]+)" cy="([\d.]+)" r="3.3" fill="(#[\da-f]+)"/g,
      ),
      ([, x, y, color]) => ({ x: Number(x), y: Number(y), color }),
    );
    const markers = Array.from(
      svg.matchAll(
        /<g stroke="(#[\da-f]+)"[^>]*translate\(([\d.]+) ([\d.]+)\)/g,
      ),
      ([, color, x, y]) => ({ x: Number(x), y: Number(y), color }),
    );
    assert.equal(plotted.length, 90);
    assert.equal(markers.length, 3);
    for (const point of plotted) {
      const distance = (m) => Math.hypot(m.x - point.x, m.y - point.y);
      const nearest = markers.reduce((a, b) =>
        distance(a) <= distance(b) ? a : b,
      );
      assert.equal(nearest.color, point.color);
    }
    centres = clusterStep(points, centres);
  }
});

test("record-chart endpoint agrees with its numerical axis across dimensions", () => {
  for (const draws of [2, 40, 140]) {
    const charts = [1, 2, 6].map((dimensions) =>
      recordChart(draws, dimensions),
    );
    const axis = charts[0].split("</g>")[0];
    for (const [index, dimensions] of [1, 2, 6].entries()) {
      const chart = charts[index];
      assert.equal(chart.split("</g>")[0], axis);
      const ticks = [
        ...chart.matchAll(/<text x="35" y="([\d.]+)"[^>]*>(\d+)<\/text>/g),
      ];
      assert.ok(ticks.length >= 2);
      const zero = Number(ticks[0][1]);
      const [, top, max] = ticks.at(-1);
      const y = Number(chart.match(/<circle cx="[\d.]+" cy="([\d.]+)"/)[1]);
      const plotted = ((zero - y) * Number(max)) / (zero - Number(top));
      let expected = 0;
      for (let k = 1; k <= draws; k++) expected += (1 / k) ** dimensions;
      assert.ok(Math.abs(plotted - expected) < 0.0003);
    }
  }
});

test("the decimal-grid hull excludes collinear midpoints and reports half-cell areas", () => {
  const line = [
    { x: 0, y: 0.1 },
    { x: 0.1, y: 0.2 },
    { x: 0.2, y: 0.3 },
  ];
  assert.deepEqual(convexHull(line), [line[0], line[2]]);
  assert.equal(hullReadout(line), "3 points · 2 hull vertices · area 0.00");
  assert.equal(hullReadout([line[0]]), "1 point · 1 hull vertex · area 0.00");
  for (const [x, y] of [
    [0, 0],
    [1, 3],
    [98, 99],
  ]) {
    const triangle = [
      [x, y],
      [x + 1, y],
      [x, y + 1],
    ].map(([a, b]) => ({ x: a / 10, y: b / 10 }));
    assert.equal(hullArea(convexHull(triangle)), 0.005);
    assert.equal(
      hullReadout(triangle),
      "3 points · 3 hull vertices · area 0.005",
    );
  }
});

test("translated geometry readings preserve decimal precision and unambiguous coordinates", () => {
  const triangle = [
    { x: 0, y: 0 },
    { x: 0.1, y: 0 },
    { x: 0, y: 0.1 },
  ];
  for (const locale of ["de", "bg"]) {
    const translate = makeTranslator(phrases(["cases"], locale), locale);
    const intersection = linePlot(-1, 0, locale);
    assert.match(translate(intersection.message), /\(-0,667; 0,667\)/);
    const single = translate(hullReadout(triangle.slice(0, 1)));
    assert.match(single, /1 [·] .+1 [·] .+0,00$/);
    assert.match(translate("Convex hull: " + hullReadout(triangle)), /0,005$/);
    assert.match(
      translate("Duplicate ignored. " + hullReadout(triangle)),
      /0,005$/,
    );
  }
});

test("every rotation of the wireframe fits the projection window even at maximum focal length", () => {
  for (let turn = -80; turn <= 80; turn++) {
    const drawing = torus(2.7, turn);
    let count = 0;
    for (const [, x, y] of drawing.matchAll(/[ML](-?[.\d]+) (-?[.\d]+)/g)) {
      assert.ok(
        +x >= 7 && +x <= 513 && +y >= 7 && +y <= 278,
        "Clipped at " + turn + "°",
      );
      count++;
    }
    assert.equal(count, 2560);
  }
});
