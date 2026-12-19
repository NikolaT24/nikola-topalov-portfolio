import { page } from "./layout.mjs";
import { projectNavigation } from "./project-navigation.mjs";
import { article } from "../src/parallax/page.mjs";
export function parallaxPage(language = "en") {
  const de = language === "de";
  return page({
    title:
      "Parallax · " +
      (de ? "Linearisierbarkeit" : "Linearizability") +
      " — Nikola Topalov",
    description: de
      ? "Zwei Replikate zeigen unterschiedliche Bilder. Prüfen Sie sechs Reihenfolgen und spielen Sie ein Kubernetes-Experiment nach."
      : "Two readers see different skies. Test all six possible orders and replay a two-pod Kubernetes experiment.",
    path: "/work/parallax/",
    active: "Work",
    entry: "entries/parallax",
    styles: ["parallax"],
    body:
      '<main id="main" class="px-main"><div class="wrap">' +
      article(de, true) +
      projectNavigation("parallax") +
      "</div></main>",
  });
}
