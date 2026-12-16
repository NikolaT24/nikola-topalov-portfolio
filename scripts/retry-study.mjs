import { replayRetry, retryFixture } from "../src/retry.ts";
import {
  initialRetryScenario,
  retrySnapshot,
  retrySteps,
  timeoutStep,
} from "../src/retry-study.ts";
import { icon } from "./icons.mjs";

export function retryStudy() {
  const frame = replayRetry(initialRetryScenario)[timeoutStep];
  return `<section class="case-section retry-study" id="lost-reply" aria-labelledby="retry-title" data-phase="timeout">
    <header class="retry-intro">
      <p class="retry-kicker">Independent protocol study</p>
      <h2 id="retry-title">The lost reply</h2>
      <p>A buyer orders 12 units and gets no reply. Did the server save the order? Retry the request in two simulated order systems and compare their ledgers.</p>
    </header>
    <div class="retry-desk">
      <form class="retry-controls" id="retry-controls">
        <label for="retry-fault"><span>What actually happened?</span>
          <select id="retry-fault" disabled data-retry-control><option value="after" selected>Reply lost after commit</option><option value="before">Request lost before commit</option></select></label>
        <label for="retry-quantity"><span>Retry quantity</span>
          <select id="retry-quantity" disabled data-retry-control><option value="same" selected>${retryFixture.originalQuantity} units · unchanged</option><option value="changed">${retryFixture.changedQuantity} units · changed</option></select></label>
        <button type="submit" class="retry-run" id="retry-run" disabled data-retry-control>${icon("play")}Retry order</button>
      </form>
      <div class="retry-trace">
        <ol class="retry-steps" aria-label="Request timeline">${retrySteps
          .map(
            (label, index) =>
              `<li><button type="button" disabled data-retry-control data-retry-step="${index}"${index === timeoutStep ? ' aria-current="step"' : ""}${index < timeoutStep ? " data-past" : ""}><span class="retry-tick" aria-hidden="true"></span><span>${label}</span></button></li>`,
          )
          .join("")}</ol>
        <div id="retry-snapshot">${retrySnapshot(frame, initialRetryScenario)}</div>
      </div>
      <div class="retry-foot">
        <p class="retry-source-note">The browser trace runs in memory. The SQLite tests stop the writer before or after commit, reopen the database and retry the order.</p>
        <a href="/downloads/lost-reply.zip" download>${icon("download")}<span>Download TypeScript and SQLite replay</span></a>
        <a href="/files/#lost-reply">View project files</a>
        <div class="retry-tools"><button id="retry-restart" type="button" disabled data-retry-control>${icon("rotate")}Restart trace</button>
          <button id="retry-share" type="button" disabled data-retry-control>${icon("share")}<span>Copy replay link</span></button></div>
        <div id="retry-manual" hidden><label for="retry-url">Replay link</label><input id="retry-url" type="url" readonly></div>
        <p id="retry-message" class="sr" role="status" aria-atomic="true"></p>
      </div>
      <noscript><p class="retry-fallback">In this example, both databases saved the order before the reply went missing. Sending the same request again creates a second plain order. The keyed handler returns PO-1001 again and keeps one order. Download the replay to run both cases.</p></noscript>
    </div>
  </section>`;
}
