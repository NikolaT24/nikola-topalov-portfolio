import { updateLocation } from "./engineering/experiment-link.ts";
import { all, get } from "./dom.ts";
import { translateText } from "./localize.ts";
import {
  replayRetry,
  retryFixture,
  type RetryFrame,
  type RetryLane,
  type RetryScenario,
} from "./retry.ts";

export const retrySteps = ["Send", "Delivery", "Timeout", "Retry", "Result"];
export const initialRetryScenario: RetryScenario = {
  fault: "after",
  payload: "same",
};
export const timeoutStep = 2;

function caption(frame: RetryFrame, scenario: RetryScenario): string {
  switch (frame.phase) {
    case "submit":
      return "Both clients send a purchase order for 12 units. The keyed client includes a fresh idempotency key.";
    case "boundary":
      return scenario.fault === "after"
        ? "Both databases save the order. The keyed handler saves the key and order details in the same transaction. Both replies go missing."
        : "The first request is lost before commit. Both databases remain empty.";
    case "timeout":
      return "Both clients see a timeout. From that message alone, neither can tell whether the order exists.";
    case "retry":
      return scenario.payload === "same"
        ? "Both clients send the same 12 units again. The keyed client reuses its original key."
        : "Both clients change the quantity to 18 and resend. The keyed client reuses its original key.";
    case "result":
      if (scenario.fault === "before")
        return "The retry is the first request that commits. Each database saves one order with the quantity on the retry.";
      return scenario.payload === "same"
        ? "The plain retry creates a second order. The keyed retry returns the saved response, including the original order ID."
        : "The plain retry creates another order with the new quantity. The keyed retry detects the changed request and rejects it.";
  }
}

const clientLabels = {
  waiting: "Waiting for a reply",
  timeout: "Timed out",
  created: "201 · Created",
  replayed: "201 · Replayed",
  conflict: "409 · Key conflict",
};

function laneMarkup(name: "plain" | "keyed", lane: RetryLane): string {
  const keyed = name === "keyed";
  const title = keyed ? "Idempotent retry" : "Plain retry";
  const counts = `<span data-retry-count>${lane.orders.length}</span> <span>${lane.orders.length === 1 ? "stored order" : "stored orders"}</span>`;
  const orders = lane.orders
    .map(
      (order) =>
        `<li><code>${order.id}</code><span>${order.quantity} <span>units</span></span></li>`,
    )
    .join("");
  return `<article class="retry-lane" data-retry-lane="${name}">
    <div class="retry-lane-head"><h3>${title}</h3>
      <p>${keyed ? `<span>Request key</span> <code>${retryFixture.key}</code>` : "No request key"}</p></div>
    <dl class="retry-receipt"><dt>Client sees</dt><dd data-retry-client="${lane.client}">${clientLabels[lane.client]}${lane.orderId ? ` <code>${lane.orderId}</code>` : ""}</dd></dl>
    <div class="retry-ledger"><div class="retry-ledger-summary"><p class="retry-count">${counts}</p><p class="retry-total"><strong data-retry-units>${lane.totalUnits}</strong> <span>units total</span></p></div>
      ${orders ? `<ul aria-label="Stored purchase orders">${orders}</ul>` : '<p class="retry-empty">No entries yet</p>'}
    </div></article>`;
}

// All interpolated values come from the deterministic ledger model.
export function retrySnapshot(
  frame: RetryFrame,
  scenario: RetryScenario,
): string {
  return `<p class="retry-caption" data-retry-caption>${caption(frame, scenario)}</p>
    <div class="retry-lanes">${laneMarkup("plain", frame.plain)}${laneMarkup("keyed", frame.keyed)}</div>`;
}

function readState(url: URL) {
  const params = url.searchParams;
  const step = params.get("replyStep") ?? "";
  const scenario: RetryScenario = {
    fault: params.get("replyFault") === "before" ? "before" : "after",
    payload:
      params.get("replyQty") === String(retryFixture.changedQuantity)
        ? "changed"
        : "same",
  };
  return {
    scenario,
    step: /^[1-5]$/.test(step) ? Number(step) - 1 : timeoutStep,
  };
}

export function mountRetryStudy(): void {
  const root = document.getElementById("lost-reply");
  if (!root || root.dataset.ready) return;
  const form = get<HTMLFormElement>("#retry-controls", root);
  const fault = get<HTMLSelectElement>("#retry-fault", root);
  const quantity = get<HTMLSelectElement>("#retry-quantity", root);
  const steps = all<HTMLButtonElement>("[data-retry-step]", root);
  const snapshot = get("#retry-snapshot", root);
  const status = get("#retry-message", root);
  const share = get<HTMLButtonElement>("#retry-share", root);
  const shareLabel = get("span", share);
  const manual = get("#retry-manual", root);
  const shareInput = get<HTMLInputElement>("#retry-url", root);
  let { scenario, step } = readState(new URL(location.href));

  function replayUrl(): URL {
    const url = new URL(location.href);
    url.searchParams.set("replyFault", scenario.fault);
    url.searchParams.set(
      "replyQty",
      String(
        scenario.payload === "same"
          ? retryFixture.originalQuantity
          : retryFixture.changedQuantity,
      ),
    );
    url.searchParams.set("replyStep", String(step + 1));
    url.hash = "lost-reply";
    return url;
  }

  function render(userAction = true) {
    const frames = replayRetry(scenario);
    const frame = frames[step];
    fault.value = scenario.fault;
    quantity.value = scenario.payload;
    for (const [index, button] of steps.entries()) {
      if (index === step) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      button.toggleAttribute("data-past", index < step);
    }
    snapshot.innerHTML = retrySnapshot(frame, scenario);
    root!.dataset.phase = frame.phase;
    manual.hidden = true;
    shareLabel.textContent = translateText("Copy replay link");
    if (userAction) {
      updateLocation(replayUrl());
      status.textContent =
        translateText(retrySteps[step]) +
        ". " +
        translateText(caption(frame, scenario));
    }
  }

  const updateScenario = () => {
    scenario = {
      fault: fault.value === "before" ? "before" : "after",
      payload: quantity.value === "changed" ? "changed" : "same",
    };
    step = timeoutStep;
    render();
  };
  fault.addEventListener("change", updateScenario);
  quantity.addEventListener("change", updateScenario);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    step = retrySteps.length - 1;
    render();
  });

  for (const [index, button] of steps.entries()) {
    button.addEventListener("click", () => {
      step = index;
      render();
    });
    button.addEventListener("keydown", (event) => {
      const next =
        event.key === "ArrowRight"
          ? index + 1
          : event.key === "ArrowLeft"
            ? index - 1
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? steps.length - 1
                : undefined;
      if (next === undefined) return;
      event.preventDefault();
      step = Math.max(0, Math.min(steps.length - 1, next));
      steps[step].focus();
      render();
    });
  }
  get("#retry-restart", root).addEventListener("click", () => {
    step = 0;
    render();
  });
  share.addEventListener("click", async () => {
    const url = replayUrl().href;
    try {
      await navigator.clipboard.writeText(url);
      if (replayUrl().href !== url) return;
      shareLabel.textContent = translateText("Link copied");
      status.textContent = translateText("Replay link copied.");
    } catch {
      if (replayUrl().href !== url) return;
      manual.hidden = false;
      shareInput.value = url;
      shareInput.focus();
      shareInput.select();
      status.textContent = translateText(
        "The replay link is selected for copying.",
      );
    }
  });
  window.addEventListener("popstate", () => {
    ({ scenario, step } = readState(new URL(location.href)));
    render(false);
  });
  for (const control of all<HTMLButtonElement | HTMLSelectElement>(
    "[data-retry-control]",
    root,
  ))
    control.disabled = false;
  root.dataset.ready = "true";
  render(false);
}
