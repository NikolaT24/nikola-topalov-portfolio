import { get } from "./dom.ts";
import { clamp } from "./domain.ts";
import { cameraDrawing, eyeDistance, maxTilt } from "./camera.ts";

export function mountCamera() {
  const tiltControls = get("#tilt-control");
  const notes = get<HTMLDetailsElement>(".camera-derivation");
  const showLinkedNote = () => {
    if (location.hash === "#print-construction") notes.open = true;
  };
  globalThis.addEventListener("hashchange", showLinkedNote);
  showLinkedNote();
  const print = get("#camera-print");
  const mount = get("#print-window");
  const input = get<HTMLInputElement>("#print-tilt");
  const output = get<HTMLOutputElement>("#tilt-output");
  const reset = get<HTMLButtonElement>("#level-print");
  const diagram = get<SVGSVGElement>("#camera-plan");
  const rays = get<SVGPathElement>("[data-rays]", diagram);
  const sheet = get<SVGPathElement>("[data-sheet]", diagram);
  const projected = get<SVGPathElement>("[data-image]", diagram);
  const supportsTilt = CSS.supports(
    "transform",
    "perspective(10px) rotateY(1deg)",
  );
  if (supportsTilt) {
    tiltControls.hidden = false;
    mount.classList.add("can-turn");
    let angle = 0;
    let scheduled = 0;
    let drag: { id: number; x: number; angle: number } | undefined;

    function paint() {
      scheduled = 0;
      const drawing = cameraDrawing(angle);
      print.style.setProperty(
        "--eye-distance",
        (print.offsetWidth * eyeDistance) / 2 + "px",
      );
      print.style.setProperty("--print-angle", angle + "deg");
      rays.setAttribute("d", drawing.rays);
      sheet.setAttribute("d", drawing.print);
      projected.setAttribute("d", drawing.image);
      diagram.setAttribute(
        "aria-label",
        "Top view of the calibration print at " +
          angle +
          " degrees, the image plane and the camera eye",
      );
      output.value = (angle < 0 ? "−" + Math.abs(angle) : angle) + "°";
      input.setAttribute("aria-valuetext", angle + " degrees");
      reset.disabled = angle === 0;
    }
    function schedule() {
      if (!scheduled) scheduled = requestAnimationFrame(paint);
    }
    function setAngle(value: number) {
      angle = clamp(Math.round(value), -maxTilt, maxTilt);
      input.value = String(angle);
      schedule();
    }

    input.addEventListener("input", () => setAngle(input.valueAsNumber));
    reset.addEventListener("click", () => {
      setAngle(0);
      input.focus({ preventScroll: true });
    });
    mount.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, angle };
      mount.setPointerCapture(event.pointerId);
      mount.classList.add("turning");
    });
    mount.addEventListener("pointermove", (event) => {
      if (drag?.id === event.pointerId)
        setAngle(
          drag.angle +
            ((event.clientX - drag.x) * maxTilt * 2) /
              Math.max(1, mount.clientWidth),
        );
    });
    function release(event: PointerEvent) {
      if (drag?.id !== event.pointerId) return;
      drag = undefined;
      mount.classList.remove("turning");
    }
    mount.addEventListener("pointerup", release);
    mount.addEventListener("pointercancel", release);
    mount.addEventListener("lostpointercapture", release);
    if ("ResizeObserver" in globalThis)
      new ResizeObserver(schedule).observe(mount);
    else globalThis.addEventListener("resize", schedule, { passive: true });
    paint();
  }
}

export function mountPortrait() {
  const original = get<HTMLAnchorElement>("#full-photograph");
  const dialog = get<HTMLDialogElement>("#photograph-dialog");
  if (typeof dialog.showModal !== "function") return;
  const close = get<HTMLButtonElement>("[data-close-photo]", dialog);
  original.setAttribute("aria-haspopup", "dialog");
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
    dialog.showModal();
    close.focus({ preventScroll: true });
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () =>
    original.focus({ preventScroll: true }),
  );
}
