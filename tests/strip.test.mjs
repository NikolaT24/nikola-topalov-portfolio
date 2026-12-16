import assert from "node:assert/strict";
import test from "node:test";
import { initialAngle, stripPoint, rasterizeStrip } from "../src/strip.ts";

function nearPoint(actual, expected) {
  for (let i = 0; i < 3; i++)
    assert.ok(Math.abs(actual[i] - expected[i]) < 1e-12);
}

test("one turn of the ruled band joins each transverse coordinate to its reflection", () => {
  const turn = 2 * Math.PI;
  for (const u of [0, 0.5, 2.4, 5.7])
    for (const v of [-1, -0.5, 0, 0.25, 1]) {
      nearPoint(stripPoint(u + turn, v), stripPoint(u, -v));
      const first = stripPoint(u, -1),
        last = stripPoint(u, 1);
      nearPoint(
        stripPoint(u, v),
        first.map((value, i) => value + ((last[i] - value) * (v + 1)) / 2),
      );
    }
});

test("the default print and rotated prints remain on the sheet with an open background", () => {
  const width = 180,
    height = 95;
  for (const angle of [initialAngle, initialAngle + 80, -110, 93]) {
    const frame = rasterizeStrip(angle, width, height);
    let opaque = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const alpha = frame[(y * width + x) * 4 + 3];
        if (alpha) {
          opaque++;
          assert.ok(x > 2 && y > 2 && x < width - 3 && y < height - 3);
        }
      }
    assert.ok(opaque > 0.15 * width * height && opaque < 0.7 * width * height);
  }
  const reference = rasterizeStrip(initialAngle, width, height);
  assert.deepEqual(
    reference,
    rasterizeStrip(initialAngle + 360, width, height),
  );
  assert.notDeepEqual(
    reference,
    rasterizeStrip(initialAngle + 45, width, height),
  );
});

test("invalid dimensions or angles fail before allocating a render target", () => {
  for (const args of [
    [0, 0, 4],
    [0, 20, 1.5],
    [0, 10_000, 10_000],
    [NaN, 10, 10],
  ])
    assert.throws(() => rasterizeStrip(...args), RangeError);
});
