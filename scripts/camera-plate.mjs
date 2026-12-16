import { cameraDrawing, maxTilt } from "../src/camera.ts";
import { icon } from "./icons.mjs";

export function cameraPlan(angle = 0) {
  const { print, rays, image, plane } = cameraDrawing(angle);
  return `<svg id="camera-plan" viewBox="0 0 140 169" role="img" aria-label="Top view of the level print, image plane and camera eye">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M70 18v128" class="plan-axis"/>
      <path d="${plane}" class="plan-plane"/>
      <path data-rays d="${rays}" class="plan-rays"/>
      <path data-image d="${image}" class="plan-image"/>
      <path data-sheet d="${print}" class="plan-print"/>
      <circle cx="70" cy="145" r="3" class="plan-eye"/>
    </g>
    <g class="plan-legend" aria-hidden="true"><text x="70" y="12" text-anchor="middle">print</text><text x="93" y="106" text-anchor="start">image</text><text x="70" y="166" text-anchor="middle">eye</text></g>
  </svg>`;
}

export function portrait() {
  return `<figure class="cover-portrait"><a class="cover-photo-link" id="full-photograph" href="/media/nikola-studio.webp" aria-label="Full photo">
    <img src="/media/portrait-print-820.webp" srcset="/media/portrait-print-460.webp 460w, /media/portrait-print-820.webp 820w, /media/nikola-studio.webp 1122w" sizes="(max-width:650px) 90vw, (max-width:1050px) 40vw, (max-width:1430px) 35vw, 490px" width="820" height="1025" alt="Nikola Topalov with folded arms, wearing a white shirt against a charcoal backdrop" fetchpriority="high">
    <span class="cover-photo-expand" aria-hidden="true">${icon("expand")}</span>
  </a></figure>`;
}

export function projectionInstrument() {
  return `<figure class="math-camera">
    <div class="math-camera-views">
      <div class="math-camera-view"><span>Camera view</span>
        <div class="print-well math-camera-stage" id="print-window"><div class="camera-print math-camera-sheet" id="camera-print">
          <img src="/media/calibration-sheet.svg" width="216" height="152" loading="lazy" decoding="async" draggable="false" alt="Calibration sheet with a square grid, a circle and its two diameters"></div></div></div>
      <div class="math-camera-view math-camera-plan"><span>Top view</span>${cameraPlan()}</div>
    </div>
    <figcaption class="math-camera-controls"><div class="tilt-control" id="tilt-control" hidden>
      <label for="print-tilt">Tilt the print</label><input id="print-tilt" type="range" min="-${maxTilt}" max="${maxTilt}" value="0" step="1"><output id="tilt-output" for="print-tilt" aria-hidden="true">0°</output><button type="button" class="level-print" id="level-print" aria-label="Level the print" title="Level the print" disabled>${icon("rotate")}</button>
    </div></figcaption>
  </figure>`;
}

export function photographDialog() {
  return `<dialog id="photograph-dialog" class="photograph-dialog" aria-label="Full studio photograph of Nikola"><div class="full-print-mat"><img src="/media/nikola-studio.webp" loading="lazy" decoding="async" width="1122" height="1402" alt="Waist-up portrait of Nikola Topalov with his arms folded"><div class="full-print-foot"><span>Nikola Topalov</span><button type="button" data-close-photo aria-label="Close full photograph">${icon("close")}Close</button></div></div></dialog>`;
}
