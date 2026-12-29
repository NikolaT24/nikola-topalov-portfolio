import { mountLanguageMenu } from "./language-menu.ts";
import { prepareToolText } from "./localize.ts";
import { get, all } from "./dom.ts";
import { mountEntrances } from "./editorial.ts";
import { mountWayfinding } from "./wayfinding.ts";

mountEntrances();
mountWayfinding();
mountLanguageMenu();

// A failed module request can remain cached by the browser until a reload.
// Keep ordinary navigation available even when search and the terminal fail.
function showToolError(opener: HTMLElement | null) {
  const german = document.documentElement.lang === "de";
  const notice = document.createElement("dialog");
  notice.className = "overlay tool-error";
  notice.setAttribute("aria-labelledby", "tool-message");
  notice.innerHTML = `<p id="tool-message">${german ? "Dieses Werkzeug konnte nicht geladen werden." : "This tool couldn’t load."}</p>
    <button type="button" autofocus>${german ? "Schließen" : "Close"}</button>
    <button type="button">${german ? "Seite neu laden" : "Reload page"}</button>`;
  const [close, reload] = notice.querySelectorAll("button");
  close.onclick = () => notice.close();
  reload.onclick = () => location.reload();
  notice.onclose = () => {
    notice.remove();
    if (!document.querySelector("dialog[open]"))
      opener?.focus({ preventScroll: true });
  };
  document.body.append(notice);
  notice.showModal();
}

let pending: { kind: string } | undefined;
function cancelPending() {
  pending = undefined;
}
window.addEventListener("pagehide", cancelPending);
document.addEventListener("pointerdown", cancelPending, true);
async function openDialog(kind: string, opener: HTMLElement | null) {
  const menu = opener?.closest("details.mobile-nav");
  const returnTo = menu?.querySelector("summary") ?? opener;
  const request = (pending = { kind });
  // Native imports already deduplicate the module. Never retain a rejected promise.
  let tools;
  try {
    [tools] = await Promise.all([import("./dialogs.ts"), prepareToolText()]);
  } catch {
    if (pending === request) {
      cancelPending();
      showToolError(returnTo);
    }
    return;
  }
  if (pending !== request) return;
  cancelPending();
  tools.openTool(kind, returnTo);
}
all<HTMLButtonElement>("[data-open]").forEach((button) =>
  button.addEventListener("click", () =>
    openDialog(button.dataset.open!, button),
  ),
);
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.isComposing || e.altKey || e.shiftKey) return;
  if (e.key === "Escape" || e.key === "Tab") cancelPending();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (e.repeat) return;
    if (pending?.kind === "palette") return cancelPending();
    const error =
      document.querySelector<HTMLDialogElement>(".tool-error[open]");
    if (error) return error.close();
    if (get<HTMLDialogElement>("#palette").open)
      get<HTMLDialogElement>("#palette").close();
    else {
      const photo = document.querySelector<HTMLDialogElement>(
        "#photograph-dialog[open]",
      );
      if (photo) {
        // A selected command must be able to reveal its destination immediately.
        photo.close();
        openDialog("palette", document.getElementById("full-photograph"));
      } else {
        openDialog(
          "palette",
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null,
        );
      }
    }
  }
});
const keySymbol = document.querySelector<HTMLElement>(".key-symbol");
if (keySymbol && !/Mac|iPhone|iPad/.test(navigator.platform)) {
  keySymbol.textContent = "Ctrl K";
}
all<HTMLDetailsElement>(".mobile-nav").forEach((menu) => {
  menu.addEventListener("click", (e) => {
    if ((e.target as Element).closest("a,button")) menu.open = false;
  });
  document.addEventListener("click", (e) => {
    if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
  });
  document.addEventListener("focusin", (e) => {
    if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
});
all<HTMLButtonElement>("[data-copy]").forEach((button) =>
  button.addEventListener("click", async () => {
    const text = button.dataset.copy!,
      hint = get("[data-copy-status]");
    try {
      if (navigator.clipboard?.writeText)
        await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement("textarea");
        field.value = text;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const ok = document.execCommand("copy");
        field.remove();
        button.focus();
        if (!ok) throw Error();
      }
      get("span", button).textContent = "Email copied";
      hint.textContent = "Email address copied.";
    } catch {
      const link = get<HTMLAnchorElement>(".mail-link");
      const range = document.createRange();
      range.selectNodeContents(link);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      get("span", button).textContent = "Email selected";
      hint.textContent = "Email address selected for copying.";
    }
  }),
);
