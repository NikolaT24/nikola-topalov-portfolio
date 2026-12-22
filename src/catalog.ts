export const email = "nikolatopalov10@gmail.com";
export const phone = "+359 889 988 366";
export const phoneHref = "tel:" + phone.replaceAll(" ", "");
export const github = "https://github.com/NikolaT24";
export const linkedin = "https://www.linkedin.com/in/nikola-topalov/";
export const resumePath = "/downloads/Nikola-Topalov-Resume.pdf";
export const editorialBoardDescription =
  "I write articles on a range of mathematical topics, collaborate with colleagues who hold PhDs, and edit and review submissions.";
export function projectPath(id: string) {
  return id === "accentmirror" ? "/accentmirror/" : `/work/${id}/`;
}
export type ProjectId =
  "geometry-engine" | "eventy" | "procurement-workbench" | "data-mining";
export interface Project {
  id: ProjectId;
  title: string;
  category: string;
  tags: string[];
  blurb: string;
  outcome: string;
  source: string;
  design: string;
  challenge: string;
  testing: string;
  stages: [string, string][];
  demo: string;
  demoNote: string;
}
export const projects: Project[] = [
  {
    id: "geometry-engine",
    title: "Geometry Engine",
    category: "Computational geometry",
    tags: ["Java 17", "Maven", "JUnit"],
    blurb:
      "I built a Java 17 library that finds the convex hull of a set of points and calculates its area, perimeter and centroid. Move the fourth point in the diagram to see when it becomes a corner.",
    outcome:
      "Seven model types, cross-product intersections, and an O(n log n) convex hull.",
    source: github + "/Geometry-Java-Project",
    design:
      "I used Andrew’s monotone chain algorithm. It sorts the distinct points, then builds the upper and lower boundaries in two passes. Sorting determines the O(n log n) running time.",
    challenge:
      "The Java line-intersection method returns a point or an empty Optional. The browser companion goes one step further and distinguishes parallel from coincident lines. It tests the determinants of the supplied coefficients exactly, so a nearly parallel pair can still have a unique intersection.",
    testing:
      "All 36 JUnit tests pass. One test shuffles 100 sets of points and checks that every hull stays the same. Others cover repeated points, collinear inputs, line intersections and malformed coordinates.",
    stages: [
      ["Model", "Seven types encode the geometric objects."],
      [
        "Algorithms",
        "A cross product gives the direction of a turn and the denominator for a line intersection.",
      ],
      [
        "GeometryEngine",
        "The command-line app calls GeometryEngine to compute the hull and summarize its measurements.",
      ],
      [
        "Application / I/O",
        "GeometryParser reads coordinates like (3, 4). GeometrySerializer writes a polygon as a semicolon-separated list of points.",
      ],
    ],
    demo: "Convex hull and line intersection",
    demoNote:
      "Add a point to the hull below or adjust the second line to explore crossing, parallel and coincident lines. These browser examples run in TypeScript.",
  },
  {
    id: "eventy",
    title: "Eventy",
    category: "Software architecture",
    tags: ["C++", "OOP", "Persistence"],
    blurb:
      "A group asks for seats A1 and C3. C3 is taken, so A1 must stay free. I kept that rule while speeding up large bookings in C++. The new validator sorts the request once. I checked its decisions against an independent reference on 2,000 batches.",
    outcome:
      "Eventy sorts each seat request once and uses binary search to check it against occupied seats.",
    source: github + "/Eventy_OOP_Practicum",
    design:
      "EventySystem handles the ticket command. SeatingPlan checks the requested seats against the seating chart. Only after the whole group passes does reserve add the seats to the occupied list and update the ticket count.",
    challenge:
      "A request for several seats must succeed as a whole. Parsing a label like B12, checking capacity, and spotting duplicates are separate operations. Eventy validates the entire batch before committing it.",
    testing:
      "The repository tests cover group bookings, duplicate seats, invalid labels and empty requests. They also check that the seat order survives a save and reload.",
    stages: [
      ["Command", "A visitor chooses one or more seat labels."],
      ["Seating plan", "Parse and validate the entire batch."],
      [
        "Reservation",
        "After validation, reserve records every seat in the group.",
      ],
      [
        "Repository",
        "StorageService saves the session on exit and restores it at startup.",
      ],
    ],
    demo: "Reservation desk",
    demoNote:
      "A browser model of assigned seating. Select a group or enter a batch directly to test rejection. Reset restores this sample theatre.",
  },
  {
    id: "procurement-workbench",
    title: "Procurement Workbench",
    category: "Client applications & REST APIs",
    tags: ["TypeScript", "REST", "Java Swing"],
    blurb:
      "A buyer orders 12 units. The server saves the order, then the reply goes missing. What should the client do? I replayed the same request against two ledgers. Saving the request key alongside the order lets the server recognize the retry and return the original order number.",
    outcome:
      "Two extra units add €49 to the sample invoice. The client identifies the wrong quantity and turns the result into a handoff note.",
    source: "/downloads/procurement-workbench.zip",
    design:
      "The invoice form and the JSON console call the same stateless HTTP service. The route validates the request against the expected fields and compares it with a fixed purchase order. Monetary amounts stay in integer cents through validation and comparison.",
    challenge:
      "An invoice can have the correct total even if its quantity and unit price are both wrong. The service compares individual fields. The buyer sees the discrepancies in plain language, and the engineer can replay the submitted payload.",
    testing:
      "Request tests cover validation and field-level differences. Review tests cover equal totals with two differing fields, decimal prices and stale replies. Browser tests follow the discrepancy from the buyer’s screen through correction and replay in the console.",
    stages: [
      [
        "Client",
        "Edit the invoice fields or submit a JSON body from the request console.",
      ],
      ["Contract", "Validate the request and its integer amounts."],
      ["Comparison", "Compare SKU, quantity, unit price, and currency."],
      [
        "Response",
        "Turn the field-level response into a handoff note and preserve the submitted payload for the engineer.",
      ],
    ],
    demo: "Request console",
    demoNote:
      "Inspect a real response from this site’s API. Choose an example or open a checked invoice from the review above.",
  },
  {
    id: "data-mining",
    title: "Data Mining Suite",
    category: "Machine learning",
    tags: ["Python", "pandas", "scikit-learn"],
    blurb:
      "Who will buy again within 30 days? I started with 541,909 transaction lines from UCI Online Retail. I compared two models with two simple rules and found that the best method depended on the size of the review list.",
    outcome:
      "Among the top 511 customers, purchase frequency identified 396 repeat buyers and gradient boosting identified 375.",
    source: github + "/Data-Mining/tree/main/repurchase",
    design:
      "I used each customer’s previous 90 days of purchases to predict the next 30. I trained on seven successive dates, chose a model on the eighth and tested it on the ninth. A customer could appear on multiple dates.",
    challenge:
      "For the last two places on the 511-person list, 565 customers tied on purchase frequency. Every possible tie-break yields 395 to 397 repeat buyers. Even the lowest count exceeds the model’s 375.",
    testing:
      "I tested the date boundaries and checked that future purchases cannot change past features. The holdout covers one month at one retailer. The separate K-means demo and classifier exercise use synthetic data.",
    stages: [
      [
        "Filter",
        "I verified the workbook checksum and dropped duplicate rows. I excluded cancellations, purchases without customer IDs and the incomplete final day.",
      ],
      [
        "Build features",
        "I counted invoices, products and units, then measured spending, basket size and the timing of purchases. Customer IDs served only to group records and break ties.",
      ],
      [
        "Compare",
        "On 10 October 2011, the first 442 customers in the gradient boosting ranking included 304 repeat buyers. Logistic regression found 303. I refitted the winning model with the validation period included.",
      ],
      [
        "Test",
        "I ranked 2,559 customers on 9 November 2011. Of those, 1,101 bought again by 8 December. I compared the model with rankings by invoice count and by most recent purchase.",
      ],
    ],
    demo: "K-means, one step at a time",
    demoNote:
      "90 deterministic points and three centroids. Each step assigns points to their nearest centroid and recomputes the means.",
  },
];
