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
