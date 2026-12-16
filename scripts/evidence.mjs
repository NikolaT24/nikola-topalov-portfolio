import { escape, externalHref } from "./layout.mjs";
import { icon } from "./icons.mjs";
import { forecastPanel } from "./forecast.mjs";
export const verification = {
  "geometry-engine": {
    heading: "When does the fourth point matter?",
    body: "Keep (0, 0), (4, 0) and (0, 3) fixed. A fourth point inside the triangle or on its edge leaves the boundary unchanged. At (4, 3), it completes a rectangle. Its area doubles while its perimeter grows by only two units.",
    headers: ["Fourth point", "Vertices", "Hull area", "Perimeter"],
    rows: [
      ["Inside · (1, 1)", "3", "6", "12"],
      ["On the edge · (2, 1.5)", "3", "6", "12"],
      ["At the corner · (4, 3)", "4", "12", "14"],
    ],
    href: "/downloads/GeometryAlgorithms.java",
    action: "Download Java algorithms",
    original:
      "https://github.com/NikolaT24/Geometry-Java-Project/tree/main/src/test/java/com/nikolat24/geometry",
    sourceLabel: "View the JUnit tests",
    detail:
      "Run mvn clean verify in the project directory. Then run the command below and replace the last point with 2,1.5 or 4,3 to check the other rows.",
    command: 'java -jar target/geometry-lab-1.0.0.jar "0,0;4,0;0,3;1,1"',
  },
  eventy: {
    heading: "What happens to the first seat?",
    body: "A buyer asks for A1 and C3. C3 is already taken. The C++ tests check that Eventy rejects the whole request and keeps both the seat map and the remaining capacity unchanged.",
    headers: ["Verification", "Observed result"],
    rows: [
      ["C++23 application", "Build succeeded with GCC 14.2"],
      ["Seating plan tests", "17 of 17 scenarios passed"],
      ["Command-line sessions", "4 of 4 scenarios passed"],
    ],
    href: "/downloads/eventy-reservations-check.cpp",
    action: "Download C++ checks",
    original:
      "https://github.com/NikolaT24/Eventy_OOP_Practicum/blob/main/src/SeatingPlan.cpp#L108-L141",
    sourceLabel: "SeatingPlan implementation",
    detail:
      "Run make test from the Eventy repository root. The C++ tests cover assigned seats and general admission. The command-line tests check purchases, refunds and saved sessions, including what happens if a save fails. The downloadable checks match tests/seating.cpp.",
  },
  "data-mining": {
    heading: "A separate test on synthetic data.",
    body: "A measured run on the project’s synthetic dataset used 30,000 observations after de-duplication, with 24,000 in the training split. The logistic classifier was evaluated over five stratified folds. Two metrics show different aspects of the same predictions.",
    headers: ["Measurement", "Observed result"],
    rows: [
      ["Mean ROC AUC", "0.89178"],
      ["Mean F1", "0.55915"],
      ["Rows held out of cross-validation", "6,000 of 30,000"],
    ],
    href: "/downloads/mining-baseline.py",
    action: "Download baseline runner",
    original:
      "https://github.com/NikolaT24/Data-Mining/blob/main/Practicum/Final-Project/mega-data-mining-suite.py#L224-L267",
    sourceLabel: "Evaluation code",
    command:
      "python -m pip install -r Practicum/Final-Project/requirements.txt\npython Practicum/Final-Project/mega-data-mining-suite.py --quick",
    detail:
      "From the Data-Mining repository root, use Python 3.12 to install the dependencies and run the five-fold benchmark. The standalone command uv run --script mining-baseline.py also reports the PCA dimensions. Both runs use seed 42 and leave the same 6,000 test rows out of scoring.",
  },
};
export function evidencePanel(id, repository) {
  const v = verification[id];
  if (!v) return "";
  const clusteringNotes =
    id === "data-mining"
      ? `<p>On 101 synthetic points, the suite selected a DBSCAN radius of 3.5. I checked every saved label against a fresh fit at that radius. The two clusters and one noise point matched. To repeat the check, install the project requirements and run python mining-clustering-check.py from the repository root.</p><a class="text-link" href="/downloads/mining-clustering-check.py" download>Download the DBSCAN check</a>`
      : "";
  const forecast = id === "data-mining";
  return `${forecast ? forecastPanel() : ""}<section class="case-section evidence" id="${forecast ? "synthetic-baseline" : "case-evidence"}"><p class="eyebrow"><span></span>Reproduced from source</p><h2>${v.heading}</h2><p class="section-copy">${v.body}</p><div class="evidence-grid"><table><caption class="sr">Measured engineering results</caption><thead><tr>${v.headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${v.rows.map(([label, ...values]) => `<tr><th scope="row">${label}</th>${values.map((n) => `<td>${n}</td>`).join("")}</tr>`).join("")}</tbody></table><div class="evidence-links"><a class="button secondary" href="${v.href}" download>${icon("download")}${v.action}</a><a class="text-link" ${externalHref(v.original)}>${v.sourceLabel}</a>${repository ? `<a class="text-link" ${externalHref(repository)}>${id === "geometry-engine" ? "Geometry Lab on GitHub" : "Source on GitHub"}</a>` : ""}</div></div><details class="proof"><summary>Reproduction notes</summary><p>${v.detail}</p>${v.command ? `<pre class="source-code" tabindex="0" translate="no"><code>${escape(v.command)}</code></pre>` : ""}${clusteringNotes}</details></section>`;
}
