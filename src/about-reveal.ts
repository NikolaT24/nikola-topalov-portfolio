import { get } from "./dom.ts";

const bounded = (n: number) => Math.min(1, Math.max(0, n));
function ease(start: number, end: number, value: number) {
  const x = bounded((value - start) / (end - start));
  return x * x * (3 - 2 * x);
}

type Grain = {
  color: number;
  x: number;
  y: number;
  release: number;
  driftX: number;
  driftY: number;
};
type Screen = {
  cell: number;
  grains: Grain[];
  frame: ImageData;
  pixels: Uint32Array;
};
const flightTime = 0.205;

/** Match the 50% 7% cover crop and apply the photograph's tint once. */
function sample(
  image: HTMLImageElement,
  width: number,
  height: number,
): Screen | null {
  const touch = matchMedia("(pointer: coarse)").matches;
  const columns = Math.min(
    touch ? 64 : 96,
    Math.max(32, Math.round(width / (touch ? 6.5 : 4.5))),
  );
  const count = Math.max(
    1,
    Math.min(180, Math.round((columns * height) / width)),
  );
  const raster = document.createElement("canvas");
  raster.width = columns;
  raster.height = count;
  const reader = raster.getContext("2d", { willReadFrequently: true });
  if (!reader) return null;
  const scale = Math.max(
    columns / image.naturalWidth,
    count / image.naturalHeight,
  );
  const w = image.naturalWidth * scale,
    h = image.naturalHeight * scale;
  reader.filter = "saturate(0.79) contrast(1.055)";
  reader.drawImage(image, (columns - w) / 2, (count - h) * 0.07, w, h);
  const colors = new Uint32Array(
    reader.getImageData(0, 0, columns, count).data.buffer,
  );
  let seed = 0x692cf;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // The actual photo stays at full resolution. The dissolve needs only a
  // handful of substeps per grain, independent of screen pixel density.
  const cell = touch ? 6 : 5;
  const frame = new ImageData(columns * cell, count * cell);
  const grains: Grain[] = [];
  for (let y = 0; y < count; y++) {
    const v = (y + 0.5) / count;
    const start = 0.106 + 0.084 * (1 - v) + 0.032 * Math.sin(2 * Math.PI * v);
    for (let x = 0; x < columns; x++) {
      grains.push({
        color: colors[y * columns + x],
        x: x * cell,
        y: y * cell,
        release: start + 0.53 * (1 - (x + 0.5) / columns) + 0.055 * noise(),
        driftX: (0.02 + 0.063 * noise()) * frame.width,
        driftY: (noise() - 0.6) * 0.085 * frame.height,
      });
    }
  }
  return { cell, grains, frame, pixels: new Uint32Array(frame.data.buffer) };
}

/** Reuse one small pixel buffer for the entire drag. Each frame has one
 * canvas upload instead of thousands of fillStyle changes and draw calls. */
function portraitScreen(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  let screen: Screen | null = null;
  let context: CanvasRenderingContext2D | null = null;
  let disabled = false;
  // Both views share storage so the alpha byte is independent of byte order.
  const rgba = new Uint8ClampedArray(4);
  const packed = new Uint32Array(rgba.buffer);
  function draw(progress: number) {
    if (disabled || !image.complete || !image.naturalWidth) return false;
    try {
      context ??= canvas.getContext("2d");
      if (!context) {
        disabled = true;
        return false;
      }
      if (!screen) {
        const rect = image.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return false;
        screen = sample(image, rect.width, rect.height);
        if (!screen) {
          disabled = true;
          return false;
        }
        canvas.width = screen.frame.width;
        canvas.height = screen.frame.height;
      }
      const { cell, grains, frame, pixels } = screen;
      const { width, height } = frame;
      pixels.fill(0);
      for (let i = 0; i < grains.length; i++) {
        const grain = grains[i];
        if (progress >= grain.release + flightTime) continue;
        let { x, y, color } = grain;
        let size = cell;
        if (progress > grain.release) {
          const flight = (progress - grain.release) / flightTime;
          size = Math.round(cell * (1 - ease(0, 1, flight)));
          if (size === 0) continue;
          const inset = (cell - size) / 2;
          x += Math.round(inset + flight * flight * grain.driftX);
          y += Math.round(inset + flight * flight * grain.driftY);
          if (x >= width || y >= height || y + size <= 0) continue;
          packed[0] = color;
          rgba[3] = 255 * (1 - ease(0.35, 1, flight));
          color = packed[0];
        }
        const right = Math.min(width, x + size);
        const bottom = Math.min(height, y + size);
        for (let row = Math.max(y, 0); row < bottom; row++) {
          const offset = row * width;
          for (let column = x; column < right; column++)
            pixels[offset + column] = color;
        }
      }
      context.putImageData(frame, 0, 0);
      return true;
    } catch {
      disabled = true;
      return false;
    }
  }
  return {
    draw,
    invalidate: () => {
      screen = null;
    },
  };
}

export function mountAboutReveal() {
  const root = document.querySelector<HTMLElement>("#about-reveal");
  if (!root || root.hasAttribute("data-enhanced")) return;
  const slider = root.querySelector<HTMLInputElement>("#about-progress")!;
  const track = root.querySelector<HTMLElement>(".about-track")!;
  const toggle = root.querySelector<HTMLButtonElement>("#about-toggle")!;
  const sheet = root.querySelector<HTMLDetailsElement>("#about-fallback")!;
  const biography = root.querySelector<HTMLElement>("#about-biography")!;
  const heading = root.querySelector<HTMLElement>("#about-title")!;
  const figure = root.querySelector<HTMLElement>(".cover-portrait")!;
  const image = figure.querySelector("img")!;
  const canvas = root.querySelector("canvas")!;
  const openLabel = toggle.querySelector<HTMLElement>("[data-about-open]")!;
  const closeLabel = toggle.querySelector<HTMLElement>("[data-about-close]")!;
  const portraitLabel = root.querySelector<HTMLElement>(
    "[data-portrait-label]",
  )!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const percent = new Intl.NumberFormat(document.documentElement.lang, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const screen = portraitScreen(canvas, image);
  let progress = sheet.open ? 1 : 0;
  let frame = 0;
  let destination: number | undefined;
  let photoAvailable: boolean | undefined;
  let bioVisible: boolean | undefined;

  function paint() {
    const grains =
      progress > 0.015 &&
      progress < 0.985 &&
      !reduced.matches &&
      screen.draw(progress);
    canvas.toggleAttribute("hidden", !grains);
    if (grains) {
      canvas.style.opacity = String(
        ease(0.015, 0.25, progress) * (1 - ease(0.88, 0.985, progress)),
      );
    }
    const portrait =
      1 - ease(grains ? 0.19 : 0.04, grains ? 0.48 : 0.74, progress);
    root!.style.setProperty("--about-photo-opacity", String(portrait));
    root!.style.setProperty(
      "--about-title-in",
      String(ease(0.33, 0.68, progress)),
    );
    root!.style.setProperty(
      "--about-first-in",
      String(ease(0.41, 0.76, progress)),
    );
    root!.style.setProperty(
      "--about-second-in",
      String(ease(0.49, 0.84, progress)),
    );
    root!.style.setProperty(
      "--about-link-in",
      String(ease(0.58, 0.93, progress)),
    );
    root!.style.setProperty("--about-progress", progress * 100 + "%");
    track.style.setProperty("--about-fraction", String(progress));
    root!.style.setProperty(
      "--cover-turn",
      String(reduced.matches ? 0 : -14 * progress),
    );
    const phase =
      progress === 0 ? "portrait" : progress === 1 ? "biography" : "dissolve";
    if (root!.dataset.phase !== phase) root!.dataset.phase = phase;
    // During playback the button drives the native thumb.
    if (destination !== undefined)
      slider.value = String(Math.round(progress * 1000) / 10);
    slider.setAttribute(
      "aria-valuetext",
      progress === 0
        ? portraitLabel.textContent!.trim()
        : progress === 1
          ? openLabel.textContent!.trim()
          : percent.format(progress),
    );
    // The pixel canvas covers the full-photo affordance before the image fades.
    // A user who pauses the slider here shouldn't open an invisible link.
    const available = progress < (grains ? 0.23 : 0.4);
    if (photoAvailable !== available) {
      photoAvailable = available;
      figure.inert = !available;
      figure.setAttribute("aria-hidden", String(!available));
      figure.toggleAttribute("data-unavailable", !available);
    }
    setBiographyVisibility(progress >= 0.67);
  }
  function setBiographyVisibility(visible: boolean) {
    if (bioVisible === visible) return;
    bioVisible = visible;
    biography.inert = !visible;
    biography.setAttribute("aria-hidden", String(!visible));
    toggle.setAttribute("aria-expanded", String(visible));
    closeLabel.hidden = !visible;
    openLabel.hidden = visible;
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    destination = undefined;
  }
  function animate(to: number, focusText: boolean) {
    stop();
    destination = to;
    const start = progress;
    const began = performance.now();
    const duration = reduced.matches ? 0 : 520 * Math.abs(to - start);
    function tick(now: number) {
      const elapsed = duration ? bounded((now - began) / duration) : 1;
      progress = start + (to - start) * ease(0, 1, elapsed);
      if (elapsed === 1) progress = to;
      paint();
      if (elapsed < 1) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        destination = undefined;
        if (to === 1 && focusText && document.activeElement === toggle) {
          heading.focus({ preventScroll: true });
          heading.scrollIntoView({ block: "nearest", behavior: "instant" });
        }
      }
    }
    if (duration) frame = requestAnimationFrame(tick);
    else tick(began);
  }
  function redraw() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      paint();
    });
  }
  function scrub() {
    // Coalesce inputs; cancelling and re-queuing on every move can starve paint.
    if (destination !== undefined) stop();
    progress = bounded(slider.valueAsNumber / 100);
    redraw();
  }
  // Grabbing a moving thumb may not fire input until the first pointer move.
  slider.addEventListener("pointerdown", () => {
    if (destination !== undefined) scrub();
  });
  slider.addEventListener("input", () => {
    // Native range controls round fractional track coordinates. Snap the
    // outermost pixels without losing the first 1% keyboard step.
    const value = slider.valueAsNumber;
    if (value > 0 && value <= 0.6) slider.valueAsNumber = 0;
    if (value < 100 && value >= 99.4) slider.valueAsNumber = 100;
    scrub();
  });
  root.addEventListener("keydown", (event) => {
    // Finish the transition before the browser chooses the next tab stop.
    // Otherwise focus can land on the outgoing link just as it becomes inert.
    if (event.key !== "Tab" || !frame) return;
    if (destination !== undefined) {
      progress = destination;
      slider.valueAsNumber = progress * 100;
    }
    stop();
    paint();
  });
  slider.addEventListener("keydown", (event) => {
    const step = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 10,
      PageDown: -10,
    }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    slider.valueAsNumber += step;
    scrub();
  });
  toggle.addEventListener("click", (e) => {
    const to =
      destination === undefined ? (progress < 0.67 ? 1 : 0) : 1 - destination;
    animate(to, e.detail === 0);
  });
  function preferenceChanged() {
    if (reduced.matches && destination !== undefined)
      animate(destination, false);
    else redraw();
  }
  if (typeof reduced.addEventListener === "function")
    reduced.addEventListener("change", preferenceChanged);
  else reduced.addListener?.(preferenceChanged);
  function invalidate() {
    screen.invalidate();
    if (progress > 0 && progress < 1) redraw();
  }
  if (typeof ResizeObserver === "function")
    new ResizeObserver(invalidate).observe(image);
  else window.addEventListener("resize", invalidate);
  image.addEventListener("load", invalidate);
  heading.tabIndex = -1;
  slider.valueAsNumber = progress * 100;
  sheet.open = true;
  root.querySelector<HTMLElement>(".about-controls")!.hidden = false;
  root.dataset.enhanced = "";
  paint();
}

export function mountPortrait() {
  const original = get<HTMLAnchorElement>("#full-photograph");
  const dialog = get<HTMLDialogElement>("#photograph-dialog");
  if (typeof dialog.showModal !== "function") return;
  const close = get<HTMLButtonElement>("[data-close-photo]", dialog);
  original.setAttribute("aria-haspopup", "dialog");
  // Start the full print on intent, without delaying a tap or downloading it
  // for every visitor who scrolls past the portrait.
  const full = get<HTMLImageElement>("img", dialog);
  const preview = get<HTMLImageElement>("img", original);
  function prepare() {
    if (full.loading !== "lazy") return;
    // Fill the frame from the responsive image already on screen while the
    // studio original loads. Both versions use the same uncropped photograph.
    if (preview.currentSrc && preview.currentSrc !== full.src) {
      full.style.backgroundImage = `url("${preview.currentSrc}")`;
      full.addEventListener(
        "error",
        () => {
          full.src = preview.currentSrc;
        },
        { once: true },
      );
    }
    full.loading = "eager";
  }
  original.addEventListener("pointerdown", prepare, { once: true });
  original.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") prepare();
  });
  original.addEventListener("focus", prepare, { once: true });
  original.addEventListener("click", (event) => {
    if (
      event.ctrlKey ||
      event.shiftKey ||
      event.metaKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    prepare();
    dialog.showModal();
    close.focus({ preventScroll: true });
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    // The top layer may already belong to another dialog after Ctrl+K.
    if (!document.querySelector("dialog[open]"))
      original.focus({ preventScroll: true });
  });
}
