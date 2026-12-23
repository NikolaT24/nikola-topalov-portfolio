import { page, externalHref } from "./layout.mjs";
import { projectNavigation } from "./project-navigation.mjs";
const source = "https://github.com/NikolaT24/AccentMirror";
const mic =
  '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/></svg>';
export function accentMirrorPage(language = "en") {
  const t = (en, de) => (language === "de" ? de : en);
  const regions = [
    [
      "us",
      t("American English", "Amerikanisches Englisch"),
      [
        ["us-a", "San Francisco"],
        ["us-b", "Iowa"],
      ],
    ],
    [
      "uk",
      t("British English", "Britisches Englisch"),
      [
        ["uk-a", t("Southern England A", "Südengland A")],
        ["uk-b", t("Southern England B", "Südengland B")],
        ["scot-a", "Edinburgh A"],
        ["scot-b", "Edinburgh B"],
      ],
    ],
  ];
  const bars = regions
    .map(
      ([key, name]) =>
        `<div class="voice-bar" data-region="${key}">
      <div><label id="am-${key}-label" for="am-${key}">${name}</label><strong id="am-${key}-score" aria-hidden="true"></strong></div>
      <meter id="am-${key}" aria-labelledby="am-${key}-label" aria-describedby="am-${key}-parts" min="0" max="100" value="0"></meter>
      <p id="am-${key}-parts"></p>
    </div>`,
    )
    .join("");
  const references = regions
    .map(
      ([key, name, entries]) =>
        `<div class="voice-sources" data-region="${key}"><h3>${name}</h3>
    ${entries.map(([key, label]) => `<button type="button" data-reference="${key}" aria-pressed="false"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1L15 8L3 15Z"/></svg><span>${label}</span><strong></strong></button>`).join("")}</div>`,
    )
    .join("");
  const title =
    "AccentMirror — " +
    t("Hear your intonation in Bulgarian", "Ihre Sprachmelodie auf Bulgarisch");
  const description = t(
    "Compare your English with American and British samples and hear your intonation in Bulgarian. Try a recording in your browser.",
    "Vergleichen Sie Ihre Aufnahme mit amerikanischen und britischen Beispielen und hören Sie Ihre Sprachmelodie auf Bulgarisch.",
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
 <p>${t("Compare your English with American and British voices. Hear your intonation in Bulgarian.", "Vergleichen Sie Ihre Aussprache mit amerikanischen und britischen Stimmen. Hören Sie Ihre Sprachmelodie auf Bulgarisch.")}</p></div>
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
 <section id="am-regional" hidden aria-labelledby="am-similarity">
 <div class="voice-metric-head"><h2 id="am-similarity">${t("English similarity", "Ähnlichkeit der Aussprache")}</h2><span id="am-source"></span></div>
 <div class="voice-bars" aria-live="polite" aria-atomic="true">${bars}</div>
 <p class="voice-caveat">${t("Each bar compares this sentence with synthetic readings. Both can be high. Small differences don’t establish an accent.", "Jeder Balken zeigt die Ähnlichkeit mit synthetischen Aufnahmen dieses Satzes. Beide Werte können hoch sein. Kleine Unterschiede lassen keinen Rückschluss auf Ihren Akzent zu.")}</p>
 <details id="am-method">
 <summary>${t("Hear the six voices and see how scoring works", "Sechs Stimmen anhören und Berechnung nachvollziehen")}</summary>
 <p>${t("Play a voice to hear the question. Sounds and the transitions between them count for 85% of each score. Rhythm accounts for 15%. Each bar shows the group average.", "Wählen Sie eine Stimme, um die Frage zu hören. Laute und ihre Übergänge zählen zu 85 %, der Rhythmus zu 15 %. Die Balken zeigen jeweils den Durchschnitt der Gruppe.")}</p>
 <p>${t("You can say the right words and still pronounce them differently. The app also compares your take with three other sentences to estimate how much of a match might occur by chance.", "Auch wenn Sie die richtigen Wörter sagen, kann Ihre Aussprache abweichen. Die App vergleicht Ihre Aufnahme mit drei weiteren Sätzen, um zufällige Übereinstimmungen abzuschätzen.")}</p>
 <div class="voice-refs">${references}</div>
 <p>${t("The labels come from the speakers used to train one speech model. All six voices share a pronunciation dictionary. Your microphone, voice and pace can affect the scores. They cannot measure fluency or predict how a listener hears you.", "Die Bezeichnungen beziehen sich auf die Sprecher, mit denen das Sprachmodell trainiert wurde. Alle sechs Stimmen nutzen dasselbe Aussprachewörterbuch. Mikrofon, Stimme und Tempo beeinflussen die Werte. Sie sagen nichts darüber aus, wie fließend Sie sprechen oder wie andere Sie hören.")}</p>
 </details>
 </section>
 <h2>${t("Compare the recordings", "Aufnahmen vergleichen")}</h2>
 <div class="voice-actions" id="am-clips">
 <button type="button" data-clip="en">${t("English", "Englisch")}</button>
 <button type="button" data-clip="bg">${t("Bulgarian baseline", "Bulgarisch · Vorlage")}</button>
 <button type="button" data-clip="pitch">${t("Bulgarian with intonation", "Bulgarisch · Sprachmelodie")}</button>
 </div>
 <p id="am-playing" aria-live="polite"></p>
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
