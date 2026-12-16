import test from "node:test";
import assert from "node:assert/strict";
import {
  eyeDistance,
  imageDistance,
  maxTilt,
  printEdge,
  cameraDrawing,
} from "../src/camera.ts";

const near = (a, b) =>
  assert.ok(Math.abs(a - b) < 1e-10, a + " differs from " + b);

test("a level print lies parallel to the image plane and spans its true calibrated width", () => {
  for (const x of [-1, -0.4, 0, 0.7, 1]) {
    const p = printEdge(x, 0);
    near(p.depth, eyeDistance);
    near(p.horizontal, x);
    near(p.imageX, (x * imageDistance) / eyeDistance);
  }
});

test("reversing the yaw mirrors corresponding image points and preserves incidence", () => {
  for (const angle of [-maxTilt, -11, 0, 19, maxTilt]) {
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      const p = printEdge(x, angle),
        mirror = printEdge(-x, -angle);
      assert.ok(p.depth > imageDistance);
      near(p.depth, mirror.depth);
      near(p.imageX, -mirror.imageX);
      near(p.horizontal * imageDistance, p.imageX * p.depth);
    }
    const drawing = cameraDrawing(angle);
    for (const geometry of Object.values(drawing))
      assert.doesNotMatch(geometry, /NaN|Infinity/);
  }
});

test("the nearer edge subtends the larger angle and the camera axis is fixed", () => {
  const left = printEdge(-1, maxTilt),
    right = printEdge(1, maxTilt);
  assert.ok(left.depth < right.depth);
  assert.ok(Math.abs(left.imageX) > Math.abs(right.imageX));
  near(printEdge(0, maxTilt).imageX, 0);
});
