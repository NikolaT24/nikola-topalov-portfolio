import { writeFile } from "node:fs/promises";
// An orthographic view of circles rotated in three dimensions. Spread the
// axes and the tilts together so the outlines form two tapering fans.
const outlines = Array.from({ length: 37 }, (_, i) => {
  const t = i / 36;
  const radius = 439 - 41 * t;
  const angle = -41 + 54 * t;
  const tilt = Math.PI * (0.412 - 0.21 * t);
  const height = radius * Math.cos(tilt);
  const points = [0, 10, 22, 36].includes(i);
  return `<g transform="rotate(${angle})">
    <ellipse rx="${radius.toFixed(2)}" ry="${height.toFixed(2)}" stroke="${i % 12 === 0 ? "#ffd3a6" : "#f6b889"}" stroke-width="${i % 12 === 0 ? 1.1 : 0.82}" opacity="${i % 12 === 0 ? 0.73 : 0.41}"/>
    ${points ? `<circle cx="-${radius.toFixed(2)}" r="${i === 0 ? 4.1 : 2.7}" fill="#f3bd92"/><circle cx="${radius.toFixed(2)}" r="3" fill="#f3bd92"/>` : ""}
  </g>`;
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-460 -356 920 712" fill="none">${outlines.join("")}</svg>`;
await writeFile(
  new URL("../public/media/cover-curves.svg", import.meta.url),
  svg,
);
