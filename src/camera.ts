import { homogeneousProjection, radians } from "./domain.ts";

/** Lengths are measured in print half-widths. The camera looks along positive z. */
export const eyeDistance = 3.6;
export const imageDistance = 1.9;
export const maxTilt = 32;

export function printEdge(x: number, degrees: number) {
  const angle = radians(degrees);
  const horizontal = x * Math.cos(angle);
  const depth = eyeDistance + x * Math.sin(angle);
  const image = homogeneousProjection(horizontal, 0, depth, imageDistance)!;
  return { horizontal, depth, imageX: image.x };
}

// A scaled plan view of the same scene, with positive z pointing up the sheet.
const eye = { x: 70, y: 145 };
const scale = 30;
const point = (x: number, depth: number) =>
  (eye.x + x * scale).toFixed(2) + "," + (eye.y - depth * scale).toFixed(2);

export function cameraDrawing(degrees: number) {
  const left = printEdge(-1, degrees);
  const right = printEdge(1, degrees);
  const a = point(left.horizontal, left.depth);
  const b = point(right.horizontal, right.depth);
  const near = point(left.imageX, imageDistance);
  const far = point(right.imageX, imageDistance);
  return {
    print: "M" + a + "L" + b,
    rays: "M" + a + "L" + point(0, 0) + "L" + b,
    image: "M" + near + "L" + far,
    plane: "M" + point(-1.6, imageDistance) + "L" + point(1.6, imageDistance),
  };
}
