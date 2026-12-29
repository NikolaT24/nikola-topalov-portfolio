import {
  email,
  github,
  linkedin,
  phone,
  phoneHref,
  resumePath,
} from "../src/catalog.ts";
import {
  chooseLanguage,
  languageNames,
  menuLanguages,
  localizedPath,
} from "../src/language.ts";
import contracts from "./paper-trail/standalone/benchmark/results.json" with { type: "json" };
import { escape, externalHref, origin } from "./layout.mjs";

const copy = {
  en: {
    first: "Nikola",
    last: "Topalov",
    role: "Software engineering student",
    intro:
      "I build search engines and test distributed systems. I study at Sofia University, where I taught geometry. I also interned at SAP.",
    check: "Try the e-invoice check",
    portfolio: "Full portfolio",
    resume: "Read résumé",
    download: "Download PDF",
    feature: "How often is the first result right?",
    scenario: (n) =>
      `I indexed ${n(contracts.descriptions)} UK tenders. In ${n(contracts.test)} test searches, my model put the right contract first ${n(contracts.reranked.exact - contracts.bm25.exact)} more times than BM25 alone.`,
    reranked: "BM25 + reranking",
    replay: "Inspect the matches and misses",
    work: "More of my work",
    contact: "Contact",
    languages: "Languages",
    proficiency:
      "Bulgarian (native), English C1, German C1, French B2, Russian B1, Spanish B1",
    skip: "Skip to content",
    cases: [
      "Ask for the time in English. Hear your intonation in Bulgarian using your microphone or a sample recording.",
      "A star appears and then vanishes. Change the timing of one read and check the replies from two Kubernetes pods.",
      "A Kubernetes Secret has changed on disk. Follow four readers to see which ones still use the old credential.",
      "Who will buy again within 30 days? I compared customer rankings on UCI Online Retail. Gradient boosting led on ROC AUC (0.705). Among the first 511 customers, purchase frequency identified 396 repeat buyers and boosting identified 375.",
      "A buyer orders 12 units, the server saves the order and the screen times out. In my REST simulation, a plain retry doubles the order. Reusing the request key returns the original confirmation.",
      "Seat C3 is taken. A group requests it alongside a free seat. Eventy leaves the free seat untouched. Sorting once and using binary search cut median validation time for 4,096 free seats from 21.91 ms to 0.232 ms in a local C++ benchmark.",
      "Can moving a single point double the area? My Java 17 library computes the convex hull, area, perimeter and centroid. Try moving the fourth point to turn a triangle into a rectangle.",
    ],
  },
  de: {
    first: "Nikola",
    last: "Topalov",
    role: "Student der Softwaretechnik",
    intro:
      "Ich entwickle Suchmaschinen und teste verteilte Systeme. An der Universität Sofia studiere ich Softwaretechnik und war Tutor für Geometrie. Bei SAP habe ich ein Praktikum absolviert.",
    check: "E-Rechnung prüfen",
    portfolio: "Gesamtes Portfolio",
    resume: "Lebenslauf lesen",
    download: "PDF herunterladen",
    feature: "Wie oft stimmt der erste Treffer?",
    scenario: (n) =>
      `Ich habe ${n(contracts.descriptions)} britische Ausschreibungen indexiert. In ${n(contracts.test)} Testanfragen lieferte mein Modell ${n(contracts.reranked.exact - contracts.bm25.exact)} richtige Ersttreffer mehr als BM25 allein.`,
    reranked: "BM25 + Reranking",
    replay: "Treffer und Fehler ansehen",
    work: "Weitere Projekte",
    contact: "Kontakt",
    languages: "Sprachen",
    proficiency:
      "Bulgarisch (Muttersprache), Englisch C1, Deutsch C1, Französisch B2, Russisch B1, Spanisch B1",
    skip: "Zum Inhalt",
    cases: [
      "Fragen Sie auf Englisch nach der Uhrzeit und hören Sie Ihre Satzmelodie auf Bulgarisch. Probieren Sie es mit dem Mikrofon oder einer Beispielaufnahme aus.",
      "Ein Stern erscheint und verschwindet wieder. Verschieben Sie einen Lesezugriff und prüfen Sie die Antworten zweier Kubernetes-Pods.",
      "Ein Kubernetes-Secret wurde auf der Festplatte aktualisiert. Prüfen Sie, welche der vier Zugriffsarten noch den alten Wert liefert.",
      "Wer kauft innerhalb von 30 Tagen erneut ein? Bei UCI Online Retail erzielte Gradient Boosting die höchste ROC-AUC (0,705). Unter den ersten 511 Kunden fand die Sortierung nach Kaufhäufigkeit 396 Wiederkäufer, Gradient Boosting 375.",
      "Ein Käufer bestellt zwölf Stück. Der Server speichert die Bestellung, die Antwort bleibt aus. In meiner REST-Simulation verdoppelt eine erneute Anfrage die Menge. Mit demselben Schlüssel erhält der Käufer die ursprüngliche Bestätigung.",
      "Eine Gruppe möchte einen freien Platz und den bereits belegten Platz C3 gemeinsam buchen. Eventy lehnt die Anfrage als Ganzes ab. Durch einmaliges Sortieren und anschließende Binärsuche sank die mediane Prüfzeit für 4.096 freie Plätze im lokalen C++-Benchmark von 21,91 auf 0,232 ms.",
      "Kann ein einziger verschobener Punkt die Fläche verdoppeln? Meine Java-Bibliothek berechnet die konvexe Hülle sowie Fläche, Umfang und Schwerpunkt. Verschieben Sie den vierten Punkt, um aus einem Dreieck ein Rechteck zu machen.",
    ],
  },
};

const exhibits = [
  ["AccentMirror", "/accentmirror/"],
  ["Parallax", "/work/parallax/#experiment"],
  ["Keyframe", "/work/keyframe/#experiment"],
  ["Data Mining Suite", "/work/data-mining/#case-evidence"],
  ["Procurement Workbench", "/work/procurement-workbench/#lost-reply"],
  ["Eventy", "/work/eventy/#performance"],
  ["Geometry Engine", "/work/geometry-engine/#hull-example"],
];
// A browser carries a URL fragment across the mobile entry redirect. Give
// full-portfolio sections a useful, script-free landing when one was shared.
const sectionLinks = {
  en: {
    open: "Open this section",
    items: [
      [
        "notebook",
        "Engineering notebook",
        "Explore the engineering experiments, technology map and mathematics behind the projects.",
      ],
      [
        "profile",
        "Experience and education",
        "SAP Business Network, software engineering at Sofia University and teaching projective geometry.",
      ],
      [
        "bench",
        "Engineering lab",
        "Try a seat reservation race, an exact geometry calculation or a data structure trace.",
      ],
      [
        "map",
        "Technical map",
        "Follow a technology from the language or API to the project where I used it.",
      ],
      [
        "lab",
        "Mathematics",
        "Explore a camera projection or the probability of a new record.",
      ],
      [
        "print-construction",
        "Perspective in two views",
        "See how the camera and its subject determine the shape of the projected image.",
      ],
    ],
  },
  de: {
    open: "Abschnitt öffnen",
    items: [
      [
        "notebook",
        "Technisches Notizbuch",
        "Entdecken Sie die technischen Experimente, die verwendeten Technologien und die mathematischen Grundlagen der Projekte.",
      ],
      [
        "profile",
        "Berufserfahrung und Studium",
        "SAP Business Network, Software Engineering an der Universität Sofia und Lehrtätigkeit in projektiver Geometrie.",
      ],
      [
        "bench",
        "Softwarelabor",
        "Untersuchen Sie konkurrierende Sitzplatzbuchungen, exakte Geometrie oder Datenstrukturen.",
      ],
      [
        "map",
        "Technische Übersicht",
        "Verfolgen Sie eine Sprache oder API bis zu dem Projekt, in dem ich sie eingesetzt habe.",
      ],
      [
        "lab",
        "Mathematik",
        "Erkunden Sie eine Kameraprojektion oder die Wahrscheinlichkeit eines neuen Rekords.",
      ],
      [
        "print-construction",
        "Perspektive in zwei Ansichten",
        "Beobachten Sie, wie Kamera und Motiv die Form des projizierten Bildes bestimmen.",
      ],
    ],
  },
};
const editionPath = (lang) => localizedPath("/linkedin/", lang);
const styles = `
* { box-sizing: border-box }
:root { color-scheme: dark; --paper: #0c0c14; --ink: #faf9ff; --muted: #c5c3d6; --rule: #3a384d; --night: #1c192e; --accent: #c3b4ff }
body { margin: 0; background: var(--paper); color: var(--ink); font: 1rem/1.48 system-ui, sans-serif }
a { color: inherit; text-decoration-thickness: 1px; text-underline-offset: .22em }
a:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px }
a:hover { text-decoration: underline }
.skip { position: absolute; left: .6rem; top: -6rem; padding: .6rem; background: var(--night); z-index: 1 }
.skip:focus { top: .6rem }
.section-jump { display: none; padding-block: 1.25rem; border-bottom: 1px solid var(--rule) }
.section-jump:target { display: block }
.section-jump h2 { font: normal 1.65rem/1.2 Georgia, serif }
.section-jump p { margin: .4rem 0; max-width: 55ch; color: var(--muted) }
.section-jump a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 650 }
.wrap { width: min(100% - 2.25rem, 68rem); margin-inline: auto }
.top { border-bottom: 1px solid var(--rule) }
.top .wrap, .top nav, .links, .contact-links { display: flex; align-items: center }
.top .wrap { justify-content: space-between; gap: .5rem; min-height: 3.2rem }
.top nav { gap: .15rem }
.top a, .links a, .contact-links a, .replay { display: inline-flex; align-items: center; min-height: 44px }
.top a { font-size: .88rem; text-decoration: none }
.top nav a { padding-inline: .33rem; color: var(--muted) }
.top nav [aria-current] { color: var(--ink); text-decoration: underline; text-decoration-thickness: 2px }
.top .full { gap: .5em; font-weight: 650; text-decoration: underline }
.opening { display: grid; gap: 1.15rem; padding-block: 1.6rem 1.55rem; align-items: center }
h1, h2, h3, p, dl, dd { margin: 0 }
h1 { font: 500 clamp(2.6rem, 10.1vw, 5.3rem)/1.02 system-ui, sans-serif; letter-spacing: -.075em }
h1 em { color:var(--accent); font: italic 1.04em/1 Georgia, serif; letter-spacing: -.055em }
.bio {display:flex;align-items:center;gap:1rem}
.bio img {width:clamp(4rem,19vw,5.6rem); height:auto;aspect-ratio:1;object-fit:cover;object-position:50% 7%;border:1px solid var(--accent);border-radius:50%;box-shadow:0 0 26px #8f6aff42}
.bio h1 {font-size:clamp(1.95rem,8.35vw,4.35rem);text-wrap:balance}
.role { margin-bottom: .3rem; font-size: .9rem; font-weight: 550; color: var(--accent) }
.intro { max-width: 39ch; margin-top: .75rem; color: var(--muted); text-wrap: pretty }
.links { gap: .3rem .7rem; flex-wrap: wrap; margin-top: .65rem }
.links a { font-size: .91rem; font-weight: 640 }
.links .resume, .links .pdf { text-decoration: none; border: 1px solid #736d8b; padding: .55rem 1rem; border-radius: 2rem; justify-content: center }
.links .resume { color: var(--paper); background: var(--accent);border-color:var(--accent) }
.links + .contact-links {margin-top:.25rem;font-weight:550;font-size:.92rem}
@media (max-width: 24rem) { .links .resume, .links .pdf { flex: 1 1 7rem; font-size: .86rem; padding-inline: .35rem } }
.feature { position: relative; background: var(--night); color: var(--ink); padding: 1.12rem 1.2rem .72rem; border-radius:1.2rem; border: 1px solid #423d60 }
.feature small { color: var(--accent); font: .84rem/1.3 ui-monospace, monospace }
.feature h2 { margin: .25rem 0 .45rem; font: normal clamp(2.05rem, 5vw, 3rem)/1.07 Georgia, serif; letter-spacing: -.046em }
.feature p { color: var(--muted); max-width: 46ch; font-size: 1rem }
.results { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .9rem; margin-block: .85rem .22rem }
.results div { position: relative; border-top: 1px solid #766f79; padding-top: .42rem }
.results div::before { content: ""; position: absolute; top: -2px; left: 0; width: var(--top1); height: 3px; background: var(--accent) }
.results dt { font-size: .82rem; color: var(--muted) }
.results dd { font: 1.65rem/1.15 Georgia, serif; font-variant-numeric: lining-nums tabular-nums }
.replay { margin-right:1rem; gap: .55rem; font-size: .93rem; font-weight: 650; color: var(--accent) }
.replay:focus-visible { outline-color: var(--accent) }
.work { padding-block: 1rem 2rem }
.work h2, footer h2 { font: normal 1.58rem/1.2 Georgia, serif; letter-spacing: -.035em }
.work ul { list-style: none; padding: 0; margin: .7rem 0 0 }
.work li { position: relative; display: grid; row-gap: .15rem; border-top: 1px solid var(--rule); padding: 1.1rem 0 }
.work h3 { font-size: 1.2rem; line-height: 1.4; letter-spacing: -.03em }
.work a { text-decoration: none }
.work a::after { content: ""; position: absolute; inset: 0 }
.work li:hover h3 a { text-decoration: underline }
.work li:focus-within { outline: 3px solid var(--accent); outline-offset: 1px }
.work a:focus-visible { outline: none; text-decoration: underline }
.work p { max-width: 61ch; color: var(--muted); font-size: 1rem }
footer { border-top: 1px solid var(--rule); padding-block: 1.2rem 2rem }
.contact-links { flex-wrap: wrap; gap: 0 1.25rem; overflow-wrap: anywhere }
.languages { margin-top: .7rem; font-size: .9rem; color: var(--muted) }
.languages dt { font-weight: 650; color: var(--ink) }
@media (prefers-reduced-motion:no-preference) {
  @keyframes enter { from {opacity:.78; transform:translateY(.5rem)} }
  .opening {animation:enter .42s ease-out}
  .links a {transition: background-color .18s ease}
  .links .resume:hover {background:#e2d9ff}
}
@media (min-width: 49rem) {
  .wrap { width: min(100% - 5rem, 68rem) }
  .opening { grid-template-columns: .98fr 1.02fr; gap: clamp(2rem, 6vw, 6rem); padding-block: 3.4rem }
  .intro { font-size: 1.13rem; margin-block: 1rem }
  .feature { padding: 1.55rem 1.65rem 1rem }
  .feature p { font-size: 1rem }
  .results { margin-top: 1.25rem }
  .work, footer .wrap { display: grid; grid-template-columns: minmax(10rem, 1fr) minmax(0, 2.3fr); gap: 2rem }
  .work { padding-block: 1.45rem 2.2rem }
  .work ul { margin: 0 }
  .work li { grid-template-columns: minmax(8.5rem, 1fr) 2.5fr; column-gap: 1.5rem; padding-block: .92rem }
  .work li:first-child { border-top: 0; padding-top: .15rem }
}
`;

export function linkedinPage(language = "en") {
  if (!menuLanguages.includes(language)) language = "en";
  const c = copy[language];
  const local = (path) => escape(localizedPath(path, language));
  const canonical = new URL(editionPath(language), origin).href;
  const image = new URL(
    "/media/social-cover" + (language === "en" ? "" : "-" + language) + ".jpg",
    origin,
  ).href;
  const title = c.first + " " + c.last + " — " + c.role;
  const alternates = menuLanguages
    .map(
      (lang) =>
        `<link rel="alternate" hreflang="${lang}" href="${escape(new URL(editionPath(lang), origin).href)}">`,
    )
    .join("");
  const sections = sectionLinks[language].items
    .map(
      ([id, title, description]) =>
        `<section class="section-jump" id="${id}" aria-labelledby="entry-${id}"><h2 id="entry-${id}">${escape(title)}</h2><p>${escape(description)}</p><a href="${local("/?view=full#" + id)}">${escape(sectionLinks[language].open)}</a></section>`,
    )
    .join("");
  const editions = menuLanguages
    .map(
      (lang) =>
        `<a href="${editionPath(lang)}" lang="${lang}" hreflang="${lang}"${lang === language ? ' aria-current="page"' : ""}>${escape(languageNames[lang])}</a>`,
    )
    .join("");
  const n = new Intl.NumberFormat(language).format;
  const pct = new Intl.NumberFormat(language, {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format;
  const results = [
    ["BM25", contracts.bm25],
    [c.reranked, contracts.reranked],
  ]
    .map(
      ([label, { top1 }]) =>
        `<div style="--top1:${(top1 * 100).toFixed(2)}%"><dt>${escape(label)}</dt><dd>${pct(top1)}</dd></div>`,
    )
    .join("");
  const projectList = exhibits
    .map(
      ([name, path], index) =>
        `<li><h3><a href="${local(path)}"><span lang="en" translate="no">${escape(name)}</span></a></h3><p>${escape(c.cases[index])}</p></li>`,
    )
    .join("");
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0c0c14">
<title>${escape(title)}</title><meta name="description" content="${escape(c.intro)}">
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/contact-icons.css"><link rel="canonical" href="${escape(canonical)}">${alternates}
<meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(c.intro)}"><meta property="og:url" content="${escape(canonical)}"><meta property="og:image" content="${escape(image)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escape(c.first + " " + c.last)}"><meta name="twitter:card" content="summary_large_image">
<style>${styles}</style></head><body>
<a class="skip" href="#main">${escape(c.skip)}</a>
<header class="top"><div class="wrap"><a class="full" href="${local("/?view=full")}">${escape(c.portfolio)}</a><nav aria-label="${escape(chooseLanguage[language])}">${editions}</nav></div></header>
<main id="main" class="wrap">${sections}
<div class="opening"><div id="overview"><div class="bio"><img src="/media/portrait-print-460.webp" alt="" width="90" height="90"><div><p class="role">${escape(c.role)}</p><h1>${escape(c.first)} <em>${escape(c.last)}</em></h1></div></div><p class="intro">${escape(c.intro)}</p><div class="links"><a class="resume" href="${local("/resume/")}">${escape(c.resume)}</a><a class="pdf" href="${local(resumePath)}" download>${escape(c.download)}</a></div><div class="contact-links"><a ${externalHref(github)}>GitHub</a><a ${externalHref(linkedin)}>LinkedIn</a><a href="mailto:${escape(email)}">${language === "en" ? "Email" : "E-Mail"}</a></div></div>
<section class="feature" aria-labelledby="contracts-title"><small lang="en" translate="no">Paper Trail</small><h2 id="contracts-title">${escape(c.feature)}</h2><p>${escape(c.scenario(n))}</p><dl class="results">${results}</dl><a class="replay" href="${local("/work/paper-trail/#contracts")}">${escape(c.replay)}</a> <a class="replay" href="${local("/work/paper-trail/#reference-check")}">${escape(c.check)}</a></section></div>
<section class="work" id="work" aria-labelledby="selected"><h2 id="selected">${escape(c.work)}</h2><ul>${projectList}</ul></section></main>
<footer id="contact"><div class="wrap"><h2>${escape(c.contact)}</h2><div><div class="contact-links"><a href="mailto:${escape(email)}">${escape(email)}</a><a href="${escape(phoneHref)}">${escape(phone)}</a><a ${externalHref(github)}>GitHub</a></div><dl class="languages" id="profile-languages"><dt>${escape(c.languages)}</dt><dd>${escape(c.proficiency)}</dd></dl></div></div></footer></body></html>`;
}
