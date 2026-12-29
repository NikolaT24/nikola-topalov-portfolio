// Orthographic projections of a circular orbit. The nearer half crosses the
// portrait once, with the two arcs meeting just outside the image.
const wrap = (content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-460 -356 920 712" fill="none">${content}</svg>`;

const light = `<defs>
  <linearGradient id="light" x1="0" x2="1" y1="0" y2="0">
    <stop stop-color="#8872f5"/><stop offset=".18" stop-color="#d8c6ff"/>
    <stop offset=".49" stop-color="#afa3ff"/><stop offset=".84" stop-color="#9ccaff"/><stop offset="1" stop-color="#8476e9"/>
  </linearGradient>
  <radialGradient id="glow">
    <stop stop-color="#fff"/><stop offset=".11" stop-color="#e7e2ff"/>
    <stop offset=".26" stop-color="#ac8dff" stop-opacity=".85"/><stop offset="1" stop-color="#7347ff" stop-opacity="0"/>
  </radialGradient>
</defs>`;
const dot = (x, y, r) =>
  `<g transform="translate(${x} ${y})"><circle r="${r * 6}" fill="url(#glow)"/><circle r="${r}" fill="white"/></g>`;
function arc(front) {
  const d = `M-404 0A404 180 0 0 ${front ? 0 : 1} 404 0`;
  return `<g transform="rotate(-24)" stroke="url(#light)">
    <path d="${d}" stroke-width="14" opacity=".045"/>
    <path d="${d}" stroke-width="5" opacity=".13"/>
    <path d="${d}" stroke-width="1.7" opacity=".94"/>
    <path d="${d}" transform="scale(.985 .96)" opacity=".4"/>
    <g stroke="none">${front ? dot(-303, 119, 5) + dot(342, 96, 3) : dot(375, -67, 5)}</g>
  </g>`;
}
const fan = Array.from({ length: 23 }, (_, i) => {
  const phase = i / 22;
  const angle = -48 + 55 * phase;
  const h = Math.round(100 + 180 * Math.sin(phase * 1.65));
  const w = Math.round(425 - 100 * phase);
  return `<ellipse rx="${w}" ry="${h}" transform="rotate(${angle.toFixed(1)})" opacity="${i % 11 === 0 ? 0.63 : 0.23}"/>`;
}).join("");
const stars = [
  [-327, -181, 3],
  [-195, -239, 2],
  [-318, 115, 3],
  [268, -127, 3],
  [177, 224, 4],
  [391, 65, 2],
  [-398, 46, 2],
];
export const sky = wrap(
  light +
    `<g stroke="url(#light)">
  ${fan}
  <circle r="275" stroke-dasharray="1 6" stroke-width="2" opacity=".63"/>
  <circle r="256" opacity=".48"/>
  <ellipse rx="448" ry="216" transform="rotate(-24)" stroke-dasharray="6 7" opacity=".42"/>
</g>` +
    arc(false) +
    stars.map((star) => dot(...star)).join(""),
);
export const foreground = wrap(light + arc(true));

// A grazing view of the cover orbit. Keep the line weights independent of screen width.
const rim = "M0 74 C340 92 655 24 1000 38";
const traces = Array.from(
  { length: 10 },
  (_, i) =>
    `<path d="M0 ${66 - 3.2 * i} C335 ${110 - i * 1.7} 637 ${6 + i * 3} 1000 ${47 - i * 3.1}" opacity="${(0.42 - i * 0.031).toFixed(3)}" vector-effect="non-scaling-stroke"/>`,
).join("");
export const horizon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 100" preserveAspectRatio="none">
<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="#0c0c14"/><stop offset=".76" stop-color="#221c44"/><stop offset="1" stop-color="#393066"/>
  </linearGradient>
  <radialGradient id="dawn" cx=".72" cy=".46" r=".45">
    <stop stop-color="#ebe3ff"/><stop offset=".12" stop-color="#b8a5ff"/><stop offset=".36" stop-color="#8661f4" stop-opacity=".8"/><stop offset="1" stop-color="#35246c" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="mist" x2="0" y2="1">
    <stop stop-color="#c1b2ff"/><stop offset=".62" stop-color="#e7e1ff"/><stop offset="1" stop-color="#eeeaff"/>
  </linearGradient>
  <linearGradient id="edge">
    <stop stop-color="#8f86ed"/><stop offset=".35" stop-color="#d2caff"/><stop offset=".72" stop-color="white"/><stop offset="1" stop-color="#aaa0ff"/>
  </linearGradient>
</defs>
<rect width="1000" height="100" fill="url(#mist)"/>
<path d="${rim}V0H0Z" fill="url(#sky)"/>
<path d="${rim}V0H0Z" fill="url(#dawn)"/>
<g fill="none" stroke="url(#edge)" stroke-width=".75">${traces}
<path d="${rim}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></g>
</svg>`;
