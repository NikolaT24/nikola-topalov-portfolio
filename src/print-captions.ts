// Keep gallery captions off the initial HTML path until the reader selects a print.
export const printCaptions: Readonly<
  Record<string, readonly [string, string]>
> = {
  "paper-trail": [
    "The invoice demo",
    "In this fictional case, invoice INV-204 bills for 14 units. The signed warehouse receipt GR-118 records 12.",
  ],
  accentmirror: [
    "One question, two melodies",
    "Listen to the Bulgarian question before and after the pitch changes from the English recording are applied.",
  ],
  parallax: [
    "The vanishing star",
    "A sees the new image. B starts later and sees the old one. The write is still in flight. Can both reads be right?",
  ],
  keyframe: [
    "The last old key",
    "At tick 4, all three volumes hold v2. Pod C still signs in with v1. Change a single read and the login succeeds.",
  ],
  "procurement-workbench": [
    "Two ledgers after a timeout",
    "Both servers saved the first order. Only the server that remembers its request key can send the same receipt twice.",
  ],
  eventy: [
    "One booking for the whole group",
    "The occupied seat cancels the group request. I checked the faster validator against a reference implementation on 2,000 batches.",
  ],
  "geometry-engine": [
    "Four points, three vertices",
    "The point (1, 1) lies inside the triangle. Only the three outer points determine its area of 6 square units.",
  ],
  "data-mining": [
    "Three ways to rank customers",
    "With 511 customers on each list, purchase frequency found 396 repeat buyers, gradient boosting 375 and recency 282.",
  ],
};
