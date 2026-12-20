import { mountLanguageMenu } from "./language-menu.ts";
import { prepareToolText } from "./localize.ts";
import { get, all } from "./dom.ts";
import { mountEntrances } from "./editorial.ts";
import { mountWayfinding } from "./wayfinding.ts";

mountEntrances();
mountWayfinding();
mountLanguageMenu();

let dialogModule: Promise<typeof import("./dialogs.ts")> | undefined;
function openDialog(kind: string, opener: HTMLElement | null) {
  const menu = opener?.closest("details.mobile-nav");
  const returnTo = menu?.querySelector("summary") ?? opener;
  dialogModule ??= import("./dialogs.ts");
  void Promise.all([
    dialogModule,
    prepareToolText()?.catch(() => undefined),
  ]).then(([m]) => m.openTool(kind, returnTo));
}
all<HTMLButtonElement>("[data-open]").forEach((button) =>
  button.addEventListener("click", () =>
    openDialog(button.dataset.open!, button),
  ),
);
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.isComposing || e.altKey || e.shiftKey) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (e.repeat) return;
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
