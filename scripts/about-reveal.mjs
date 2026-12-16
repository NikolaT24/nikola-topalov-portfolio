import { portrait } from "./camera-plate.mjs";

/** The native disclosure is also the biography when scripting is unavailable. */
export function aboutReveal() {
  return `<div class="about-reveal" id="about-reveal">
    <div class="about-controls" hidden>
      <div class="about-track">
        <label for="about-progress" class="sr">Portrait to biography</label>
        <input id="about-progress" type="range" min="0" max="100" step="0.1" value="0" aria-controls="about-biography">
      </div>
      <button id="about-toggle" type="button" aria-controls="about-biography" aria-expanded="false">
        <span data-about-open>About me</span><span data-about-close hidden>Show portrait</span>
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 8h10M8 3v10"/></svg>
      </button>
      <span class="sr" data-portrait-label hidden>Portrait</span>
    </div>
    <div class="about-stage">
      ${portrait()}
      <canvas class="about-grains" aria-hidden="true" hidden></canvas>
      <details class="about-sheet" id="about-fallback">
        <summary>About me</summary>
        <section class="about-biography" id="about-biography" aria-labelledby="about-title">
          <h2 id="about-title">How I work</h2>
          <p>I taught projective geometry at Sofia University. Tilt the sheet in my camera demo and its circle becomes an ellipse. The overhead view shows why.</p>
          <p>I built my invoice checker around two views, too. The buyer sees two extra units on the bill. The engineer can replay the exact request.</p>
          <a class="about-experience" href="#profile">View my experience</a>
        </section>
      </details>
    </div>
  </div>`;
}
