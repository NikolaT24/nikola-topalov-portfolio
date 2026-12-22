import { wholeInput } from "./whole-input.ts";
import { all, get } from "./dom.ts";
import { localizeHref, translateText } from "./localize.ts";
import {
  projectPath,
  projects,
  email,
  resumePath,
  github,
  linkedin,
} from "./catalog.ts";
import { intersect, type Line } from "./domain.ts";
import { localizedReading, readingLanguage } from "./language.ts";
type Action = {
  label: string;
  group: string;
  alias?: string;
  href?: string;
  tool?: string;
  download?: boolean;
};
const paperTrail = { id: "paper-trail", title: "Paper Trail" };
const keyframe = { id: "keyframe", title: "Keyframe" };
const terminalProjects = [
  paperTrail,
  { id: "accentmirror", title: "AccentMirror" },
  { id: "parallax", title: "Parallax" },
  keyframe,
  ...projects,
];
const profileActions = [
  { label: "GitHub", group: "Profile", href: github },
  { label: "LinkedIn", group: "Profile", href: linkedin },
];
const commands: Action[] = [
  { label: "Overview", group: "Navigate", href: "/#overview" },
  {
    label: "Projects",
    alias: "Selected work",
    group: "Navigate",
    href: "/#work",
  },
  { label: "Notebook", group: "Navigate", href: "/#notebook" },
  { label: "Project files", group: "Navigate", href: "/files/" },
  {
    label: "The lost reply · API retries and idempotency",
    group: "Project",
    href: "/work/procurement-workbench/#lost-reply",
  },
  {
    label: "AccentMirror · Try the microphone",
    alias:
      "speech intonation pitch accent audio voice record microphone English Bulgarian Mikrofon Aufnahme Englisch Bulgarisch Sprachmelodie",
    group: "Project",
    href: projectPath("accentmirror"),
  },
  {
    label: "Parallax · Distributed systems",
    alias:
      "linearizability Linearisierbarkeit distributed systems concurrency Kubernetes trace debugging AI review REST",
    group: "Project",
    href: "/work/parallax/",
  },
  {
    label: "Keyframe · Kubernetes Secret rotation",
    alias:
      "Docker Kubernetes K8s credential management key rotation Secrets container kind subPath Secret-Rotation",
    group: "Project",
    href: "/work/keyframe/",
  },
  {
    label: "Paper Trail · RAG and vector search",
    group: "Project",
    href: "/work/" + paperTrail.id + "/",
  },
  {
    label: "Paper Trail · Compare English and German queries",
    group: "Project",
    href: "/work/paper-trail/#translation",
  },
  {
    label: "Paper Trail · Anatomy of a decision",
    group: "Project",
    href: "/work/paper-trail/#decision",
  },
  {
    label: "Peppol · E-invoicing rules and Python tests",
    group: "Engineering",
    href: "/work/paper-trail/#reference-check",
  },
  {
    label: "LLM tool calling · Check citations",
    group: "Engineering",
    href: "/work/paper-trail/#citation-check",
  },
  {
    label: "Invoice review · buyer and REST client",
    group: "Engineering",
    href: "/work/procurement-workbench/#client-review",
  },
  {
    label: "Concurrency lab · model checker",
    group: "Engineering",
    href: "/engineering/concurrency/",
  },
  {
    label: "Precision lab · exact orientation",
    group: "Engineering",
    href: "/engineering/precision/",
  },
  {
    label: "Data structures · linked list cycle detection · Floyd and Brent",
    group: "Engineering",
    href: "/engineering/structures/#cycle",
  },
  {
    label: "Data structures · persistent segment tree · versioned seats",
    group: "Engineering",
    href: "/engineering/structures/#versions",
  },
  {
    label: "Data structures · reverse a linked list",
    group: "Engineering",
    href: "/engineering/structures/#list",
  },
  {
    label: "Data structures · binary search trees",
    group: "Engineering",
    href: "/engineering/structures/#tree",
  },
  { label: "Math lab", group: "Navigate", href: "/#lab" },
  { label: "Technical knowledge graph", group: "Navigate", href: "/#map" },
  {
    label: "UI / Frameworks · Java Swing",
    group: "Engineering",
    href: "/?route=ui#map",
  },
  {
    label: "Speech processing · AccentMirror",
    alias: "Web Audio DTW pitch tracking Sprachsignalverarbeitung Tonhöhe",
    group: "Engineering",
    href: "/?route=speech#map",
  },
  { label: "Spoken languages", group: "Profile", href: "/#profile-languages" },
  {
    label: "Profile and experience",
    alias: "SAP education Ausbildung",
    group: "Navigate",
    href: "/#profile",
  },
  { label: "Contact Nikola", group: "Navigate", href: "/#contact" },
  { label: "View résumé", alias: "CV", group: "Navigate", href: "/resume/" },
  {
    label: "Download résumé",
    alias: "CV PDF",
    group: "Action",
    href: resumePath,
    download: true,
  },
  { label: "Open terminal", group: "Action", tool: "terminal" },
  ...projects.map((p) => ({
    label: p.title,
    // Include methods from the demos and downloadable checks as well as the card tags.
    alias: [
      p.category,
      ...p.tags,
      ...(p.id === "data-mining"
        ? ["PCA", "DBSCAN", "K-means", "clustering"]
        : []),
    ].join(" "),
    group: "Project",
    href: "/work/" + p.id + "/",
  })),
  { label: "Email Nikola", group: "Contact", href: "mailto:" + email },
  ...profileActions,
];
const palette = get<HTMLDialogElement>("#palette"),
  term = get<HTMLDialogElement>("#terminal"),
  input = get<HTMLInputElement>("#palette-input"),
  list = get<HTMLUListElement>("#palette-list"),
  paletteFeedback = get("#palette-feedback");
let active = 0,
  results: Action[] = [],
  booted = false,
  returnTo: HTMLElement | null = null;
function dismiss() {
  if (palette.open) palette.close();
  if (term.open) term.close();
}
function actionLink(href: string) {
  const link = document.createElement("a");
  const target = localizeHref(href);
  // Keep the experiment's query and unsaved controls when moving between sections.
  link.href = target.startsWith(location.pathname + "#")
    ? target.slice(location.pathname.length)
    : target;
  if (/^https?:$/.test(link.protocol) && link.origin !== location.origin) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  return link;
}
function navigate(action: Action) {
  if (action.tool) {
    openTool(action.tool);
    return;
  }
  if (!action.href) return;
  if (!action.download && action.href.startsWith("/")) returnTo = null;
  dismiss();
  const link = actionLink(action.href);
  if (action.download) link.download = "";
  document.body.append(link);
  link.click();
  link.remove();
}
function select(index: number) {
  active = index;
  all<HTMLElement>("[role=option]", list).forEach((el, i) =>
    el.setAttribute("aria-selected", String(i === active)),
  );
  const selected = list.children[active] as HTMLElement | undefined;
  if (selected) {
    input.setAttribute("aria-activedescendant", selected.id);
    selected.scrollIntoView({ block: "nearest" });
  } else input.removeAttribute("aria-activedescendant");
}
function searchKey(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}
function renderResults() {
  // Punctuation between a project and its subtitle is optional when searching.
  const terms = searchKey(input.value).split(/\s+/).filter(Boolean);
  results = commands.filter((a) => {
    const key = searchKey(
      [
        a.label,
        translateText(a.label),
        a.alias,
        a.alias && translateText(a.alias),
        a.group,
        translateText(a.group),
        a.href,
      ].join(" "),
    );
    return terms.every((term) => key.includes(term));
  });
  list.replaceChildren();
  active = 0;
  list.hidden = results.length === 0;
  input.setAttribute("aria-expanded", String(!list.hidden));
  paletteFeedback.textContent = list.hidden
    ? translateText("No matching commands.")
    : "";
  if (list.hidden) {
    input.removeAttribute("aria-activedescendant");
    return;
  }
  results.forEach((action, i) => {
    const item = document.createElement("li");
    item.id = "cmd-" + i;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(i === 0));
    const label = document.createElement("span"),
      category = document.createElement("small");
    label.textContent = translateText(action.label);
    category.textContent = translateText(action.group);
    item.append(label, category);
    item.addEventListener("mousedown", (e) => e.preventDefault());
    item.addEventListener("click", () => navigate(action));
    list.append(item);
  });
  list.scrollTop = 0;
  input.setAttribute("aria-activedescendant", "cmd-0");
}
function line(text: string, kind = "out", command?: HTMLElement) {
  const node = document.createElement("p");
  node.className = "terminal-" + kind;
  // Echo the visitor’s own command and the service’s JSON response verbatim.
  if (kind === "in" || /^HTTP \d{3}\n/.test(text)) {
    node.translate = false;
    node.textContent = text;
  } else node.textContent = translateText(text);
  const log = get("#terminal-log");
  if (command) command.after(node);
  else log.append(node);
  while (log.childElementCount > 100) log.firstElementChild?.remove();
  log.scrollTop = log.scrollHeight;
  return node;
}
const history: string[] = [];
let historyAt = 0;
let draft = "";
async function execute(raw: string) {
  draft = "";
  if (!raw.trim()) {
    historyAt = history.length;
    return;
  }
  const [cmd, ...args] = raw.trim().split(/\s+/),
    argument = args.join(" ");
  history.push(raw);
  if (history.length > 100) history.shift();
  historyAt = history.length;
  const command = line("$ " + raw, "in");
  // Keep a delayed result beside its command. A cleared or pruned command stays gone.
  const reply = (text: string) => {
    if (command.isConnected) line(text, "out", command);
  };
  switch (cmd.toLowerCase()) {
    case "help":
      line(
        "whoami · ls · open <project|github|linkedin> · intersect a b c d e f · orient ax ay bx by cx cy · race 2|3|4 · structures cycle|versions|list|tree · api <order-id> · contact · resume · date · pwd · clear",
      );
      break;
    case "whoami":
      line(
        "Nikola Topalov. Software engineering student at Sofia University. I build REST APIs and client tools, and have experience with SAP Business Network support workflows.",
      );
      break;
    case "pwd":
      line("/home/nikola/portfolio");
      break;
    case "ls":
      line(terminalProjects.map((p) => p.id + "  —  " + p.title).join("\n"));
      break;
    case "open": {
      const profile = profileActions.find(
        (item) => item.label.toLowerCase() === argument.toLowerCase(),
      );
      if (profile) {
        navigate(profile);
        break;
      }
      const project = terminalProjects.find(
        (p) =>
          p.id === argument.toLowerCase() ||
          p.title.toLowerCase() === argument.toLowerCase() ||
          translateText(p.title).toLocaleLowerCase() ===
            argument.toLocaleLowerCase(),
      );
      if (project)
        navigate({
          label: project.title,
          group: "Project",
          href: projectPath(project.id),
        });
      else line("Use ls to see the project names.");
      break;
    }
    case "intersect": {
      const n = args.map(Number);
      if (n.length !== 6 || !n.every(Number.isFinite)) {
        line(
          "Usage: intersect a b c d e f  (ax + by + c = 0 and dx + ey + f = 0)",
        );
        break;
      }
      const first: Line = { a: n[0], b: n[1], c: n[2] },
        second: Line = { a: n[3], b: n[4], c: n[5] };
      try {
        const hit = intersect(first, second);
        if (hit.kind === "point") {
          const language = readingLanguage();
          const x = localizedReading(String(hit.point.x), language);
          const y = localizedReading(String(hit.point.y), language);
          line(`Intersection = (${x}, ${y})`);
        } else line(hit.kind);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        line(error.message);
      }
      break;
    }
    case "structures": {
      const target = argument.toLowerCase();
      if (["cycle", "versions", "list", "tree"].includes(target))
        navigate({
          label: "Data structures",
          group: "Engineering",
          href: "/engineering/structures/#" + target,
        });
      else line("Usage: structures cycle|versions|list|tree");
      break;
    }
    case "race": {
      const n = wholeInput(args[0] ?? "", 2, 4);
      if (args.length !== 1 || (n !== 2 && n !== 3 && n !== 4)) {
        line("Usage: race 2|3|4");
        break;
      }
      try {
        const { runCheck } = await import("./engineering/run-check.ts");
        const report = await runCheck({ kind: "schedules", clients: n });
        if (report.kind === "schedules") {
          const { split, cas } = report.result;
          reply(
            split.total +
              " legal schedules · split violations " +
              split.violations +
              " · compare-exchange violations " +
              cas.violations,
          );
        }
      } catch {
        reply("The schedule check could not finish.");
      }
      break;
    }
    case "orient": {
      if (args.length !== 6) {
        line("Usage: orient ax ay bx by cx cy");
        break;
      }
      try {
        const values = args.map((raw) => {
          const value = wholeInput(raw, -1e9, 1e9);
          if (value === null) throw new RangeError();
          return value;
        });
        const { orient, signLabel } =
          await import("./engineering/precision.ts");
        const v = orient([
          [values[0], values[1]],
          [values[2], values[3]],
          [values[4], values[5]],
        ]);
        reply(
          signLabel(v.sign) +
            " · raw binary64 " +
            v.determinant +
            " · " +
            v.path +
            " path",
        );
      } catch {
        reply("Enter six integers between −10⁹ and 10⁹.");
      }
      break;
    }
    case "api": {
      if (!/^[A-Za-z0-9-]{1,40}$/.test(argument)) {
        line("Usage: api PO-1042");
        break;
      }
      try {
        const response = await fetch(
          "/api/v1/orders/" + encodeURIComponent(argument),
          { signal: AbortSignal.timeout(8000) },
        );
        const body = await response.json();
        reply(`HTTP ${response.status}\n${JSON.stringify(body, null, 2)}`);
      } catch {
        reply("The order service could not be reached.");
      }
      break;
    }
    case "contact": {
      const contacts = line("");
      const mail = actionLink("mailto:" + email);
      mail.textContent = email;
      contacts.append(mail);
      for (const profile of profileActions) {
        const link = actionLink(profile.href);
        link.textContent = profile.label;
        contacts.append("\n", link);
      }
      break;
    }
    case "resume":
      navigate({ label: "View résumé", group: "Navigate", href: "/resume/" });
      break;
    case "date":
      line(
        new Date().toLocaleString(
          document.documentElement.lang === "en"
            ? "en-GB"
            : document.documentElement.lang,
          {
            timeZone: "Europe/Sofia",
            timeZoneName: "short",
          },
        ),
      );
      break;
    case "clear":
      get("#terminal-log").replaceChildren();
      break;
    default:
      line("Unknown command. Type help to see available commands.");
  }
}
function init() {
  if (booted) return;
  booted = true;
  const terminalInput = get<HTMLInputElement>("#terminal-input");
  line("Portfolio shell · Type help to list commands.");
  line("Try: intersect 1 1 -3 1 -1 -1   or   api PO-1042");
  input.addEventListener("input", renderResults);
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      // The search field's default Escape action can swallow the dialog shortcut.
      e.preventDefault();
      palette.close();
      return;
    }
    if (!results.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      select(
        (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
          results.length,
      );
    }
    if (e.key === "Enter") {
      e.preventDefault();
      navigate(results[active]);
    }
  });
  get<HTMLFormElement>("#terminal-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = terminalInput.value;
    terminalInput.value = "";
    void execute(raw);
  });
  terminalInput.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    if (historyAt === history.length) {
      if (!history.length || e.key === "ArrowDown") return;
      draft = terminalInput.value;
    }
    e.preventDefault();
    historyAt = Math.max(
      0,
      Math.min(history.length, historyAt + (e.key === "ArrowUp" ? -1 : 1)),
    );
    terminalInput.value = history[historyAt] ?? draft;
  });
  for (const dialog of [palette, term]) {
    get<HTMLButtonElement>("[data-close]", dialog).addEventListener(
      "click",
      () => dialog.close(),
    );
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          dialog.close();
      }
    });
    dialog.addEventListener("close", () => {
      if (!palette.open && !term.open) {
        document.body.classList.remove("dialog-open");
        returnTo?.focus({ preventScroll: true });
      }
    });
  }
}
export function openTool(kind: string, opener?: HTMLElement | null) {
  init();
  if (
    !palette.open &&
    !term.open &&
    document.activeElement instanceof HTMLElement
  )
    returnTo = opener ?? document.activeElement;
  dismiss();
  const dialog = kind === "terminal" ? term : palette;
  document.body.classList.add("dialog-open");
  dialog.showModal();
  if (dialog === palette) {
    input.value = "";
    renderResults();
    input.focus();
  } else get<HTMLInputElement>("#terminal-input").focus();
}
