/** Stations use percentages of a fixed schematic, with separate route ordering on small screens. */
export interface Station {
  label: string;
  x: number;
  y: number;
  kind: string;
  detail: string;
  href: string;
  link: string;
}

const workbench = "/work/procurement-workbench/";
const eventy = "/work/eventy/";
const data = "/work/data-mining/";
const geometry = "/work/geometry-engine/";
const mirror = "/accentmirror/";
const structures = "/engineering/structures/";

export const stations = {
  typescript: {
    label: "TypeScript",
    x: 9,
    y: 7,
    kind: "Language",
    detail:
      "The invoice form turns text into a typed request. Prices travel as integer cents so the buyer and the API agree on the amount.",
    href: workbench + "#architecture",
    link: "Read the client architecture",
  },
  rest: {
    label: "REST APIs",
    x: 29,
    y: 7,
    kind: "Interface",
    detail:
      "Change an invoice in the buyer’s workbench, then replay its exact JSON payload. Both views call the same reconciliation endpoint.",
    href: workbench + "#client-review",
    link: "Open the invoice workbench",
  },
  validation: {
    label: "Validation",
    x: 50,
    y: 14,
    kind: "Shared concept",
    detail:
      "A matching total can hide a wrong quantity and a wrong unit price. The service checks each field. Eventy applies the same principle to every seat in a batch.",
    href: workbench + "#demo",
    link: "Send a test request",
  },
  invoice: {
    label: "Invoice review",
    x: 89,
    y: 7,
    kind: "Live application",
    detail:
      "Find the two extra units on the invoice, correct the quantity and check the response. A handoff note records what the buyer and engineer saw.",
    href: workbench + "#client-review",
    link: "Review the invoice",
  },
  cpp: {
    label: "C++",
    x: 9,
    y: 21,
    kind: "Language",
    detail:
      "Eventy sorts a copy of the requested seats, checks for duplicates and uses binary search to find conflicts. The ticket keeps the original seat order.",
    href: eventy + "#performance",
    link: "Compare the C++ implementations",
  },
  concurrency: {
    label: "Concurrency",
    x: 70,
    y: 21,
    kind: "Systems",
    detail:
      "Two clients can read the same free seat before either commits. Step through the interleaving, then switch to an atomic claim and compare confirmations.",
    href: "/engineering/concurrency/",
    link: "Replay the race",
  },
  reservations: {
    label: "Seat reservations",
    x: 89,
    y: 21,
    kind: "Live application",
    detail:
      "Request a free seat and an occupied seat together. The seating plan rejects the whole batch and leaves the free seat available.",
    href: eventy + "#demo",
    link: "Try a reservation",
  },
  pointers: {
    label: "References",
    x: 9,
    y: 35,
    kind: "Representation",
    detail:
      "Two nodes can carry the same value. Reverse these links one write at a time and inspect the address each node points to.",
    href: structures + "?values=7,2,9,4&step=2#list",
    link: "Inspect a pointer write",
  },
  lists: {
    label: "Linked lists",
    x: 29,
    y: 35,
    kind: "Data structure",
    detail:
      "Make the tail point back into the list. Compare Floyd and Brent on identical links, then locate the entry and measure the cycle.",
    href: structures + "#cycle",
    link: "Compare cycle detection",
  },
  traversal: {
    label: "Traversal",
    x: 50,
    y: 35,
    kind: "Algorithm",
    detail:
      "A traversal chooses which node to visit next. For a binary search tree, each comparison selects the left or right subtree. Compare the search path in a balanced tree with the same keys in a chain.",
    href: structures + "?shape=balanced&op=search&key=10&step=4#tree",
    link: "Trace a tree traversal",
  },
  trees: {
    label: "Trees",
    x: 70,
    y: 35,
    kind: "Data structure",
    detail:
      "A seat update copies the path from the leaf to the root. Unchanged subtrees keep the same identities across booking versions.",
    href: structures + "#versions",
    link: "Inspect a persistent tree",
  },
  insertion: {
    label: "BST insertion",
    x: 89,
    y: 35,
    kind: "Live experiment",
    detail:
      "Follow the comparisons that place 5 to the left of 6. Try an existing key to see how the insertion routine handles a duplicate.",
    href: structures + "?shape=balanced&op=insert&key=5&step=4#tree",
    link: "Inspect the insertion of 5",
  },
  java: {
    label: "Java",
    x: 9,
    y: 56,
    kind: "Language",
    detail:
      "I use Java for geometry algorithms and the desktop invoice inspector. In Geometry Engine, I use the sign of a determinant to decide which points form the boundary.",
    href: geometry + "#hull-example",
    link: "Compare the two shapes",
  },
  swing: {
    label: "Java Swing",
    x: 29,
    y: 49,
    kind: "Desktop UI framework",
    detail:
      "The desktop invoice inspector compares a purchase order with a supplier invoice offline. Filter the table to see just the fields that differ.",
    href: workbench + "#desktop-client",
    link: "Explore the Swing client",
  },
  tableModel: {
    label: "Table models",
    x: 60,
    y: 49,
    kind: "Desktop UI architecture",
    detail:
      "The Swing table model holds the comparison. A row filter changes which fields are visible while preserving the original order and invoice.",
    href: "/source/InvoiceReview.java",
    link: "Read the Java source",
  },
  forms: {
    label: "Accessible forms",
    x: 89,
    y: 49,
    kind: "Web interface",
    detail:
      "The browser client labels each editable invoice field. Submit a change with the keyboard and a live status message announces the result.",
    href: workbench + "#client-review",
    link: "Try the invoice form",
  },
  geometry: {
    label: "Geometry",
    x: 29,
    y: 63,
    kind: "Domain",
    detail:
      "Line intersections and hull boundaries reduce to orientation decisions. Try parallel lines and repeated points in the Geometry Engine companion.",
    href: geometry + "#demo",
    link: "Try the geometry engine",
  },
  algorithms: {
    label: "Algorithms",
    x: 50,
    y: 70,
    kind: "Shared concept",
    detail:
      "The hull algorithm keeps extreme turns. K-means repeatedly assigns points to their nearest centre. Both reveal a rule you can test at each step.",
    href: geometry + "#demo",
    link: "Inspect the geometry algorithms",
  },
  orientation: {
    label: "Exact orientation",
    x: 89,
    y: 63,
    kind: "Live experiment",
    detail:
      "Three integer points make a left turn that binary64 rounds to zero. The filtered predicate checks an error bound before falling back to exact integer arithmetic.",
    href: "/engineering/precision/",
    link: "Test a geometric predicate",
  },
  python: {
    label: "Python",
    x: 9,
    y: 77,
    kind: "Language",
    detail:
      "I used 90 days of purchases to predict who would buy again within 30 days. Change the list size to see when counting invoices beats gradient boosting.",
    href: data + "#case-evidence",
    link: "Compare the customer rankings",
  },
  clustering: {
    label: "Clustering",
    x: 70,
    y: 77,
    kind: "Algorithm",
    detail:
      "Assign each point to its nearest centre, then move each centre to its cluster mean. The squared error shows what changes after every iteration.",
    href: data + "#demo",
    link: "Advance one iteration",
  },
  evaluation: {
    label: "Retrieval evaluation",
    x: 89,
    y: 77,
    kind: "Experiment",
    detail:
      "Which method ranks the signed receipt first for the English delivery question? Compare the results, then remove the receipt and check the answer again.",
    href: "/work/paper-trail/?compare=delivery-after#translation",
    link: "Compare the evidence in Paper Trail",
  },
  webAudio: {
    label: "Web Audio",
    x: 9,
    y: 91,
    kind: "Browser API",
    detail:
      "An AudioWorklet captures your question in short blocks. The recording stays in this tab, and you can try a sample without using the microphone.",
    href: mirror + "#studio",
    link: "Record or try a sample",
  },
  alignment: {
    label: "Time alignment",
    x: 36,
    y: 91,
    kind: "Algorithm",
    detail:
      "You can say “tell me” quickly or draw it out. Dynamic time warping locates the phrase in your recording by matching it to an English reference.",
    href: mirror + "#alignment",
    link: "See how the phrases line up",
  },
  pitch: {
    label: "Pitch tracking",
    x: 64,
    y: 91,
    kind: "Signal processing",
    detail:
      "Let your pitch rise on “time”. A pitch tracker follows the vowel and skips pauses where there is no pitch to measure.",
    href: mirror + "#intonation",
    link: "Explore pitch transfer",
  },
  accentmirror: {
    label: "AccentMirror",
    x: 89,
    y: 91,
    kind: "Live application",
    detail:
      "Ask for the time in English. Compare the same Bulgarian voice before and after it follows the rises and falls of your question.",
    href: mirror + "#studio",
    link: "Try AccentMirror",
  },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof stations;
interface Route {
  id: string;
  label: string;
  color: string;
  stops: readonly StationId[];
  initial: StationId;
}
export const routes = [
  {
    id: "clients",
    label: "API clients",
    color: "#82c6ff",
    stops: ["typescript", "rest", "validation", "invoice"],
    initial: "rest",
  },
  {
    id: "systems",
    label: "C++ systems",
    color: "#efb778",
    stops: ["cpp", "validation", "concurrency", "reservations"],
    initial: "concurrency",
  },
  {
    id: "structures",
    label: "Data structures",
    color: "#78dac0",
    stops: ["pointers", "lists", "traversal", "trees", "insertion"],
    initial: "lists",
  },
  {
    id: "ui",
    label: "UI / Frameworks",
    color: "#e4d67e",
    stops: ["java", "swing", "tableModel", "forms"],
    initial: "swing",
  },
  {
    id: "geometry",
    label: "Geometry",
    color: "#c2a9fa",
    stops: ["java", "geometry", "algorithms", "orientation"],
    initial: "geometry",
  },
  {
    id: "learning",
    label: "Machine learning",
    color: "#f2a6b0",
    stops: ["python", "algorithms", "clustering", "evaluation"],
    initial: "clustering",
  },
  {
    id: "speech",
    label: "Speech processing",
    color: "#89e3ff",
    stops: ["webAudio", "alignment", "pitch", "accentmirror"],
    initial: "accentmirror",
  },
] as const satisfies readonly Route[];

export type RouteId = (typeof routes)[number]["id"];
export const initialRoute = routes[0];
export const stationIds = Object.keys(stations) as StationId[];
export const routesFor = (id: StationId) =>
  routes.filter((r) => (r.stops as readonly StationId[]).includes(id));
