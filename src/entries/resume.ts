import "../app.ts";
import { all, get } from "../dom.ts";
import { translateText } from "../localize.ts";

const navigation = get<HTMLAnchorElement>(".mast .nav-resume");
const textLabel = navigation.textContent;
function showView() {
  const preview = location.hash === "#preview";
  navigation.href = preview ? "#main" : "#preview";
  navigation.textContent = preview ? textLabel : "PDF";
  navigation.title = translateText(preview ? "Read as text" : "Preview PDF");
  navigation.setAttribute(
    "aria-label",
    preview ? textLabel! : "PDF · " + translateText("Résumé preview"),
  );
}
window.addEventListener("hashchange", showView);
window.addEventListener("pageshow", showView);
showView();

for (const options of all(".cv-options")) {
  const download = get<HTMLAnchorElement>("a[download]", options);
  const filename = new URL(download.href).pathname.split("/").pop()!;
  download.download = filename;
  const more = get<HTMLDetailsElement>(".cv-save", options);
  const status = get(".cv-feedback", options);
  const print = get<HTMLButtonElement>("[data-print-pdf]", options);
  const share = get<HTMLButtonElement>("[data-share-pdf]", options);
  const copy = get<HTMLButtonElement>("[data-copy-pdf]", options);
  // A webview can silently ignore attachments. Keep the ordinary link and
  // show the independent save options without guessing whether it succeeded.
  download.addEventListener("click", () => {
    more.open = true;
  });
  copy.hidden = false;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(download.href);
      status.textContent = translateText("Download link copied.");
    } catch {
      const field = document.createElement("input");
      field.readOnly = true;
      field.value = download.href;
      field.setAttribute("aria-label", translateText("Download link"));
      status.replaceChildren(translateText("Copy the selected link."), field);
      field.focus();
      field.select();
    }
  };
  if (typeof window.print === "function") {
    print.hidden = false;
    print.onclick = async () => {
      try {
        await get<HTMLImageElement>(".cv-paper img").decode();
        window.print();
      } catch {
        status.textContent = translateText(
          "Print is unavailable here. Open the download link in your browser.",
        );
      }
    };
  }
  // Ask the platform whether it accepts PDF files before offering its
  // native sheet. Only fetch this visitor's chosen language, on demand.
  if (!navigator.share || !navigator.canShare || typeof File === "undefined")
    continue;
  const pdf = (body: BlobPart) =>
    new File([body], filename, { type: "application/pdf" });
  try {
    if (!navigator.canShare({ files: [pdf("%PDF-")] })) continue;
  } catch {
    continue;
  }
  share.hidden = false;
  share.onclick = async () => {
    share.disabled = true;
    status.textContent = "";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(download.href, {
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const blob = await response.blob();
      clearTimeout(timeout);
      if ((await blob.slice(0, 5).text()) !== "%PDF-") throw Error();
      await navigator.share({ files: [pdf(blob)] });
    } catch (error) {
      if (
        controller.signal.aborted ||
        !(error instanceof DOMException && error.name === "AbortError")
      )
        status.textContent = translateText(
          "The PDF could not be shared. Try the download link.",
        );
    } finally {
      clearTimeout(timeout);
      share.disabled = false;
    }
  };
}
