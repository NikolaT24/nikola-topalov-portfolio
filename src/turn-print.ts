import { all, get } from "./dom.ts";
import { clamp } from "./domain.ts";

/** A static print is already on the page. Allocate a canvas and load the rasterizer only on first use. */
export function mountPrint(): void {
  const stage = get("#strip-stage");
  const canvas = get<HTMLCanvasElement>("#strip-canvas");
  const poster = get<HTMLImageElement>(".strip-poster");
  const output = get<HTMLOutputElement>("#strip-angle");
  const buttons = all<HTMLButtonElement>("[data-strip-step]");
  const initial = Number(stage.dataset.angle);
  stage.setAttribute("role", "slider");
  stage.tabIndex = 0;
  stage.setAttribute("aria-label", "Rotate the Möbius strip");
  stage.setAttribute("aria-describedby", "strip-help");
  stage.setAttribute("aria-valuemin", "-90");
  stage.setAttribute("aria-valuemax", "90");
  stage.setAttribute("aria-valuenow", String(initial));
  stage.setAttribute("aria-valuetext", initial + " degrees");
  let angle = initial;
  let pointer: { id: number; x: number; angle: number } | undefined;
  let renderer: typeof import("./strip.ts") | undefined;
  let loading: Promise<void> | undefined;
  let frame = 0;
  let unavailable = false;
  function paint() {
    frame = 0;
    if (angle === initial) {
      poster.hidden = false;
      canvas.hidden = true;
    } else if (renderer) {
      const width = Math.min(
        960,
        Math.max(
          2,
          Math.round(stage.clientWidth * Math.min(devicePixelRatio || 1, 1.5)),
        ),
      );
      const height = Math.round(width / renderer.stripAspect);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      renderer.drawStrip(canvas, angle);
      canvas.hidden = false;
      poster.hidden = true;
    }
    stage.setAttribute("aria-valuenow", String(angle));
    stage.setAttribute("aria-valuetext", angle + " degrees");
    output.value = angle + "°";
    for (const button of buttons)
      button.disabled =
        Number(button.dataset.stripStep) < 0 ? angle === -90 : angle === 90;
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function turn(value: number) {
    if (unavailable) return;
    angle = clamp(Math.round(value), -90, 90);
    if (renderer || angle === initial) {
      queue();
      return;
    }
    loading ??= import("./strip.ts")
      .then((module) => {
        if (!canvas.getContext("2d")) throw new Error("Missing canvas context");
        renderer = module;
        queue();
      })
      .catch(() => {
        unavailable = true;
        stage.setAttribute("aria-disabled", "true");
        stage.tabIndex = -1;
        buttons.forEach((button) => (button.disabled = true));
        get("#strip-help").textContent = "Static print";
        angle = initial;
        output.value = initial + "°";
      });
  }
  for (const button of buttons)
    button.addEventListener("click", () =>
      turn(angle + Number(button.dataset.stripStep)),
    );
  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary || unavailable) return;
    pointer = { id: e.pointerId, x: e.clientX, angle };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("is-turning");
  });
  stage.addEventListener("pointermove", (e) => {
    if (pointer?.id === e.pointerId)
      turn(
        pointer.angle +
          (e.clientX - pointer.x) * (150 / Math.max(250, stage.clientWidth)),
      );
  });
  function stop(e: PointerEvent) {
    if (pointer?.id === e.pointerId) {
      pointer = undefined;
      stage.classList.remove("is-turning");
    }
  }
  stage.addEventListener("pointerup", stop);
  stage.addEventListener("pointercancel", stop);
  stage.addEventListener("lostpointercapture", stop);
  stage.addEventListener("keydown", (e) => {
    const keys: Record<string, number> = {
      ArrowRight: angle + 5,
      ArrowUp: angle + 5,
      ArrowLeft: angle - 5,
      ArrowDown: angle - 5,
      PageUp: angle + 15,
      PageDown: angle - 15,
      Home: -90,
      End: 90,
    };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      turn(keys[e.key]);
    }
  });
  if ("ResizeObserver" in window)
    new ResizeObserver(() => {
      if (!canvas.hidden && stage.clientWidth > 0) queue();
    }).observe(stage);
}
