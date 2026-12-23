import { SR } from "./speech.mjs";
import { unpack } from "./reference.mjs";
import { wav } from "./wav.mjs";
import { reflect } from "./reflect.mjs";

const $ = (id) => document.getElementById("am-" + id);
const t = (en, de) => (document.documentElement.lang === "de" ? de : en);
const player = $("player"),
  record = $("record"),
  sample = $("sample"),
  file = $("file");
const choices = [...document.querySelectorAll("#am-clips [data-clip]")];
const refs = [...document.querySelectorAll("#am-method [data-reference]")];
const status = $("status"),
  initial = status.textContent;
let capture,
  clips,
  url,
  assets,
  version = 0;

function state(mode, message) {
  const live = mode === "recording";
  const busy = mode === "pending";
  record.disabled = busy;
  record.dataset.recording = String(live);
  record.querySelector("span").textContent = live
    ? t("Stop", "Stopp")
    : t("Record", "Aufnehmen");
  file.disabled = sample.disabled = live || busy;
  $("clear").hidden = !(live || busy || clips);
  $("tracking").hidden = !live;
  $("results").hidden = !clips;
  status.textContent = message;
}
function release() {
  if (!capture) return;
  const { stream, recorder, context, timer, watchdog } = capture;
  capture = undefined;
  clearInterval(timer);
  clearTimeout(watchdog);
  if (recorder) {
    recorder.port.onmessage = null;
    recorder.disconnect();
  }
  stream?.getTracks().forEach((track) => track.stop());
  context.close().catch(() => {});
}
function forgetURL() {
  if (!player.hasAttribute("src")) return;
  player.pause();
  player.removeAttribute("src");
  player.load();
  if (url) URL.revokeObjectURL(url);
  url = undefined;
}
function reset(message = initial) {
  version++;
  release();
  forgetURL();
  file.value = "";
  clips = undefined;
  $("method").open = false;
  $("playing").textContent = "";
  renderScores();
  state("idle", message);
}
function renderScores(demo = false) {
  const regions = clips?.regional;
  $("regional").hidden = !regions;
  $("source").textContent = !regions
    ? ""
    : demo
      ? t("Synthetic sample", "Synthetisches Beispiel")
      : t("Your recording", "Ihre Aufnahme");

  for (const key of ["us", "uk"]) {
    const row = regions?.[key],
      meter = $(key);
    meter.value = row?.score ?? 0;
    const percent = row ? row.score + "%" : "";
    meter.setAttribute("aria-valuetext", percent);
    $(key + "-score").textContent = percent;
    $(key + "-parts").textContent = row
      ? t("Sound ", "Klang ") +
        row.sound +
        "% · " +
        t("Rhythm ", "Rhythmus ") +
        row.rhythm +
        "%"
      : "";
  }
  for (const button of refs) {
    const key = button.dataset.reference.replace("-", "/") + "/4";
    const row = regions && clips.scores.find((entry) => entry.key === key);
    button.querySelector("strong").textContent = row ? row.score + "%" : "";
    button.setAttribute("aria-pressed", "false");
  }
}
function selectAudio(active) {
  forgetURL();
  for (const button of [...choices, ...refs])
    button.setAttribute("aria-pressed", String(button === active));
  $("playing").textContent = active.querySelector("span")?.textContent || "";
}
function choose(label, play = true) {
  if (!clips?.[label]) return;
  for (const button of choices) button.hidden = !clips[button.dataset.clip];
  selectAudio(choices.find((button) => button.dataset.clip === label));
  url = URL.createObjectURL(
    new Blob([wav(clips[label])], { type: "audio/wav" }),
  );
  player.src = url;
  if (play) player.play().catch(() => {}); // The native controls also work with autoplay disabled.
}
for (const button of refs) {
  button.onclick = () => {
    if (!clips?.regional) return;
    selectAudio(button);
    player.src = new URL(
      button.dataset.reference + ".mp3",
      import.meta.url,
    ).href;
    player.play().catch(() => {});
  };
}
player.addEventListener("error", () => {
  if (player.error && player.hasAttribute("src"))
    $("playing").textContent = t(
      "Audio unavailable. Choose another clip.",
      "Audio nicht verfügbar. Wählen Sie eine andere Aufnahme.",
    );
});
for (const button of choices)
  button.onclick = () => choose(button.dataset.clip);
$("clear").onclick = () => {
  reset();
  record.focus();
};
window.addEventListener("pagehide", () => reset());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && capture)
    reset(t("Recording cancelled.", "Aufnahme abgebrochen."));
});

async function bytes(name) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw Error();
  return response.arrayBuffer();
}
async function decode(data) {
  const decoder = new OfflineAudioContext(1, 1, SR);
  const sound = await decoder.decodeAudioData(data);
  if (sound.duration > 15.1) throw Error();
  return sound.getChannelData(0);
}
async function convert(x, rate) {
  if (rate === SR) return x;
  const context = new OfflineAudioContext(
    1,
    Math.ceil((x.length * SR) / rate),
    SR,
  );
  const src = context.createBufferSource();
  src.buffer = context.createBuffer(1, x.length, rate);
  src.buffer.copyToChannel(x, 0);
  src.connect(context.destination);
  src.start();
  return (await context.startRendering()).getChannelData(0);
}
async function compareTake(input, demo = false) {
  const token = version;
  state("pending", t("Matching the question…", "Die Frage wird abgeglichen…"));
  try {
    assets ??= Promise.all([
      bytes("4-1.mp3").then(decode),
      bytes("references.bin").then((data) => unpack(new Uint8Array(data))),
      bytes("timing.json").then((data) =>
        JSON.parse(new TextDecoder().decode(data)),
      ),
    ]).catch((e) => {
      assets = undefined;
      throw e;
    });
    const [x, args] = await Promise.all([input, assets]);
    if (token !== version) return;
    clips = reflect(x, ...args);
    const result = clips.pitch
      ? demo
        ? t(
            "Synthetic sample. Compare the two Bulgarian readings.",
            "Synthetisches Beispiel. Vergleichen Sie beide bulgarischen Fassungen.",
          )
        : t(
            "Your pitch is mapped to the Bulgarian voice. Compare the two readings.",
            "Ihre Sprachmelodie wurde auf die bulgarische Stimme übertragen. Vergleichen Sie beide Fassungen.",
          )
      : clips.pitch === null
        ? t(
            "No reliable pitch change. Try again with more expression.",
            "Keine sichere Tonhöhenänderung. Versuchen Sie es mit mehr Betonung.",
          )
        : t(
            "No reliable score. Read the entire question again in a quiet room.",
            "Keine zuverlässige Bewertung. Lesen Sie die ganze Frage in ruhiger Umgebung erneut vor.",
          );
    renderScores(demo);
    state("idle", result);
    choose(clips.pitch ? "pitch" : "en", !!clips.pitch);
  } catch {
    if (token === version)
      reset(
        t(
          "Couldn’t process this audio. Try the full question in a clear recording of up to 15 seconds, or use the sample.",
          "Ton konnte nicht verarbeitet werden. Lesen Sie die ganze Frage in bis zu 15 Sekunden vor oder testen Sie das Beispiel.",
        ),
      );
  }
}
sample.onclick = () => {
  reset();
  compareTake(bytes("4.mp3").then(decode), true);
};
file.onchange = () => {
  const f = file.files?.[0];
  if (!f) return;
  reset();
  if (f.size > 12 * 1024 * 1024)
    return reset(
      t("Choose a file up to 12 MB.", "Wählen Sie eine Datei bis 12 MB."),
    );
  compareTake(f.arrayBuffer().then(decode));
};
const unavailable = t(
  "Microphone unavailable. Allow microphone access in your browser, open this page in Safari or Chrome, or choose a file.",
  "Kein Mikrofonzugriff. Erlauben Sie den Zugriff im Browser, öffnen Sie die Seite in Safari oder Chrome oder wählen Sie eine Datei.",
);
function stop() {
  if (!capture?.recorder || record.disabled) return;
  state("pending", t("Finishing…", "Die Aufnahme endet…"));
  clearInterval(capture.timer);
  capture.recorder.port.postMessage("stop");
  capture.stream.getTracks().forEach((track) => track.stop());
  capture.watchdog = setTimeout(() => reset(unavailable), 2000);
}
record.onclick = async () => {
  if (capture) return stop();
  reset();
  const token = version;
  state(
    "pending",
    t("Waiting for microphone access…", "Warten auf Mikrofonzugriff…"),
  );
  try {
    const context = new AudioContext();
    const session = (capture = { context });
    const ready = context.resume().catch(() => {});
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (version !== token) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    session.stream = stream;
    session.watchdog = setTimeout(() => reset(unavailable), 6000);
    await Promise.all([
      ready,
      context.audioWorklet.addModule(new URL("capture.mjs", import.meta.url)),
    ]);
    if (version !== token) return;
    clearTimeout(session.watchdog);
    const source = context.createMediaStreamSource(stream);
    const meter = context.createAnalyser();
    meter.fftSize = 1024;
    const frames = new Float32Array(meter.fftSize);
    const recorder = (session.recorder = new AudioWorkletNode(
      context,
      "voice-capture",
    ));
    recorder.port.onmessage = ({ data }) => {
      if (token !== version) return;
      const rate = context.sampleRate;
      release();
      compareTake(convert(data, rate));
    };
    recorder.onprocessorerror = () => {
      if (token === version) reset(unavailable);
    };
    stream.getAudioTracks()[0].onended = () => {
      if (token === version) stop();
    };
    source.connect(meter);
    meter.connect(recorder);
    // The worklet only collects input and writes silence to its output.
    recorder.connect(context.destination);
    state(
      "recording",
      t(
        "Recording. Read the question, then press Stop.",
        "Aufnahme läuft. Lesen Sie die Frage vor und drücken Sie Stopp.",
      ),
    );
    const start = performance.now();
    const tick = () => {
      if (token !== version) return;
      const elapsed = (performance.now() - start) / 1000;
      meter.getFloatTimeDomainData(frames);
      $("level").value = Math.min(
        1,
        Math.sqrt(frames.reduce((sum, x) => sum + x * x, 0) / frames.length) *
          5,
      );
      $("time").textContent = Math.floor(elapsed) + " / 12 s";
      if (elapsed >= 12) stop();
    };
    session.timer = setInterval(tick, 100);
    tick();
  } catch {
    if (token === version) reset(unavailable);
  }
};
reset();
