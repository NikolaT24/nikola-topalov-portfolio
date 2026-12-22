import { page, externalHref } from "./layout.mjs";
import { projectNavigation } from "./project-navigation.mjs";
const source = "https://github.com/NikolaT24/AccentMirror";
const mic =
  '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/></svg>';
export function accentMirrorPage(language = "en") {
  const t = (en, de) => (language === "de" ? de : en);
  const title =
    "AccentMirror — " +
    t("Hear your intonation in Bulgarian", "Ihre Sprachmelodie auf Bulgarisch");
  const description = t(
    "Record an English question and hear its rises and falls in a Bulgarian sentence. Try the microphone or a sample in your browser.",
    "Sprechen Sie eine englische Frage ein und hören Sie Ihre Sprachmelodie auf Bulgarisch. Probieren Sie das Mikrofon oder eine Beispielaufnahme aus.",
  );
  const alt = t(
    "Two profiles drawn in cyan and violet exchange a sound wave.",
    "Zwei Profile aus türkisfarbenen und violetten Linien tauschen eine Schallwelle aus.",
  );
  return page({
    title: title + " · Nikola Topalov",
    description,
    path: "/accentmirror/",
    active: "Work",
    shareImage: "/media/accentmirror.jpg",
    shareAlt: alt,
    styles: ["accentmirror"],
    body: `<main id="main" class="voice-page"><div class="wrap">
 <div class="voice-intro">
 <div><a class="voice-sub" href="/#work">${t("Projects", "Projekte")}</a>
 <h1>AccentMirror</h1>
 <p>${t("What would your English intonation sound like in Bulgarian?", "Wie klingt Ihre englische Sprachmelodie auf Bulgarisch?")}</p></div>
 <img src="/media/accentmirror.jpg" width="1280" height="670" alt="${alt}">
 </div>
 <section id="studio" aria-labelledby="am-say">
 <div class="voice-copy">
 <h2 id="am-say">${t("Read this question aloud", "Lesen Sie diese Frage laut vor")}</h2>
 <p class="voice-prompt" lang="en" translate="no">Could you tell me what time it is?</p>
 <p class="voice-target" lang="bg-BG" translate="no">Може ли да ми кажете колко е часът?</p>
 </div>
 <div class="voice-desk">
 <div class="voice-actions">
 <button type="button" id="am-record" disabled>${mic}<span>${t("Record", "Aufnehmen")}</span></button>
 <button type="button" id="am-sample" disabled>${t("Try a sample", "Beispiel testen")}</button>
 <button type="button" id="am-clear" hidden>${t("Clear", "Löschen")}</button>
 </div>
 <div id="am-tracking" hidden><meter id="am-level" min="0" max="1" value="0" aria-label="${t("Mic level", "Mikrofonpegel")}"></meter><span id="am-time"></span></div>
 <p id="am-status" role="status">${t("Your voice stays in this tab. The microphone stops after 12 seconds.", "Ihre Stimme bleibt in diesem Tab. Die Aufnahme endet nach 12 Sekunden.")}</p>
 <noscript>${t("Enable JavaScript to try the microphone.", "Aktivieren Sie JavaScript, um das Mikrofon auszuprobieren.")}</noscript>
 <div class="voice-upload"><label for="am-file">${t("Or choose an audio file", "Oder Audiodatei wählen")}<input type="file" id="am-file" accept="audio/*,.m4a,.wav,.mp3" disabled></label><span>15 s · 12 MB</span></div>
 </div>
 <div id="am-results" hidden>
 <h2>${t("Compare the recordings", "Aufnahmen vergleichen")}</h2>
 <div class="voice-actions" id="am-clips">
 <button type="button" data-clip="en">${t("English", "Englisch")}</button>
 <button type="button" data-clip="bg">${t("Bulgarian baseline", "Bulgarisch · Vorlage")}</button>
 <button type="button" data-clip="pitch">${t("Bulgarian with intonation", "Bulgarisch · Sprachmelodie")}</button>
 </div>
 <audio id="am-player" aria-label="${t("Recording playback", "Aufnahme abspielen")}" controls preload="metadata"></audio>
 </div></section>
 <section class="voice-notes">
 <h2>${t("What carries over?", "Was wird übertragen?")}</h2>
 <div>
 <p>${t("Try it twice. Stress “tell me” the first time, then lift your voice on “time”. Listen for the change in the Bulgarian version.", "Probieren Sie es zweimal. Betonen Sie zuerst „tell me“ und heben Sie beim zweiten Mal die Stimme bei „time“. Achten Sie darauf, wie sich die bulgarische Version verändert.")}</p>
 <p id="alignment">${t("I paired three groups of words by meaning. For example, “tell me” corresponds to <span lang='bg-BG' translate='no'>„да ми кажете“</span>. Dynamic time warping finds each group in your recording, even when your pace differs from the reference.", "Ich habe drei Wortgruppen nach ihrer Bedeutung einander zugeordnet. So entspricht „tell me“ dem bulgarischen Ausdruck <span lang='bg-BG' translate='no'>„да ми кажете“</span>. Dynamic Time Warping ordnet die Gruppen Ihrer Aufnahme zu, auch wenn Sie schneller oder langsamer als die Vorlage sprechen.")}</p>
 <p id="intonation">${t("The demo tracks pitch in voiced sounds and applies the rises and falls to a fixed Bulgarian voice, one group at a time. It cannot tell you how a listener rates your accent.", "Die Demo misst die Tonhöhe in stimmhaften Lauten und überträgt die Sprachmelodie jeder Wortgruppe auf eine vorgegebene bulgarische Stimme. Wie andere Ihren Akzent wahrnehmen, lässt sich daraus nicht ableiten.")}</p>
 <p>${t("The full desktop project adds voice conversion, rhythm controls, four prompts and blind comparisons.", "Die vollständige Desktopversion bietet Stimmumwandlung, Rhythmusanpassung, vier Sätze und Blindvergleiche.")}</p>
 <div class="voice-links"><a href="/?route=speech#map">${t("View the technical map", "Zur technischen Themenkarte")}</a><a ${externalHref(source)}>${t("View project on GitHub", "Projekt auf GitHub")}</a><a ${externalHref(source + "/blob/main/dist/credits/index.html")}>${t("Audio credits", "Audioquellen")}</a></div>
 </div></section>
 ${projectNavigation("accentmirror")}</div></main><script type="module" src="/voice/demo.mjs"></script>`,
  });
}
