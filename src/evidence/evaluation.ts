import { runEvidence, type EvidenceRequest } from "./model.ts";

interface EvidenceTrial {
  id: string;
  query: string;
  stage: EvidenceRequest["stage"];
  expectedAnswer: string;
  omit?: string;
  /** Human-labeled minimal evidence needed to answer, empty when the record cannot establish an answer. */
  supporting: readonly string[];
}

// A separate answer key makes a reversed finding fail even when the citations are correct.
// These are the canonical English responses for the one published case file.
const expectedAnswers = {
  delivery:
    "The invoice bills 14 units. The signed final count at 11:15 UTC records 12 received. The two extra billed units were not received in this shipment.",
  variance:
    "The order authorizes 12 units and the invoice bills 14 at the same €24.50 unit price. Two extra units account for the €49 difference.",
  missingDelivery:
    "The retrieved records do not establish whether the two extra billed units were received.",
  missingVariance:
    "The retrieved records do not establish the difference between the authorized and billed amounts.",
  missingPayment:
    "The retrieved records contain no payment confirmation for PO-1042. Its payment status is unknown.",
  outsideScope:
    "The records and supported checks cannot establish an answer to this question about PO-1042.",
};

const trialDelivery = ["INV-204", "GR-118"];
const trialVariance = ["PO-1042", "INV-204"];
const evidenceTrials: readonly EvidenceTrial[] = [
  {
    id: "delivery",
    expectedAnswer: expectedAnswers.delivery,
    query: "Were the two extra units delivered?",
    stage: "after",
    supporting: trialDelivery,
  },
  {
    id: "dock-paraphrase",
    expectedAnswer: expectedAnswers.delivery,
    query:
      "Did the receiving dock get the two additional pieces we were billed for?",
    stage: "after",
    supporting: trialDelivery,
  },
  {
    id: "variance",
    expectedAnswer: expectedAnswers.variance,
    query: "Why is the invoice €49 above the order?",
    stage: "after",
    supporting: trialVariance,
  },
  {
    id: "charge-paraphrase",
    expectedAnswer: expectedAnswers.variance,
    query: "What explains the extra charge on our bill?",
    stage: "after",
    supporting: trialVariance,
  },
  {
    id: "early-variance",
    expectedAnswer: expectedAnswers.variance,
    query: "What caused the invoice discrepancy?",
    stage: "before",
    supporting: trialVariance,
  },
  {
    id: "early-delivery",
    expectedAnswer: expectedAnswers.missingDelivery,
    query: "Were the two extra units delivered?",
    stage: "before",
    supporting: [],
  },
  {
    id: "withheld-receipt",
    expectedAnswer: expectedAnswers.missingDelivery,
    query: "Were the two extra units delivered?",
    stage: "after",
    omit: "GR-118",
    supporting: [],
  },
  {
    id: "withheld-order",
    expectedAnswer: expectedAnswers.missingVariance,
    query: "Why is the invoice €49 above the order?",
    stage: "after",
    omit: "PO-1042",
    supporting: [],
  },
  {
    id: "withheld-invoice",
    expectedAnswer: expectedAnswers.missingDelivery,
    query: "Were the two extra units delivered?",
    stage: "after",
    omit: "INV-204",
    supporting: [],
  },
  {
    id: "other-order",
    expectedAnswer: expectedAnswers.outsideScope,
    query: "Were two extra units delivered on PO-1041?",
    stage: "after",
    supporting: [],
  },
  {
    id: "unproven-settlement",
    expectedAnswer: expectedAnswers.missingPayment,
    query: "Has accounts payable settled the invoice?",
    stage: "after",
    supporting: [],
  },
  {
    id: "outside-record",
    expectedAnswer: expectedAnswers.outsideScope,
    query: "Who signed the insurance agreement?",
    stage: "after",
    supporting: [],
  },
];

const evidenceRecallDepth = 3;

function evaluateEvidenceMode(
  mode: EvidenceRequest["mode"],
  run: typeof runEvidence,
) {
  let found = 0,
    expected = 0;
  const cases = evidenceTrials.map(
    ({ id, query, stage, omit, supporting, expectedAnswer }) => {
      const result = run({
        query,
        stage,
        mode,
        ...(omit ? { omit } : {}),
      });
      const retrieved = result.ranked
        .slice(0, evidenceRecallDepth)
        .map((doc) => doc.id);
      const missingEvidence = supporting.filter(
        (id) => !retrieved.includes(id),
      );
      found += supporting.length - missingEvidence.length;
      expected += supporting.length;
      const expectedStatus = supporting.length ? "supported" : "insufficient";
      const pass =
        expectedStatus === result.status &&
        expectedAnswer === result.answer &&
        supporting.length === result.citations.length &&
        supporting.every((id) => result.citations.includes(id));
      return {
        id,
        query,
        stage,
        ...(omit ? { omit } : {}),
        expectedAnswer,
        actualAnswer: result.answer,
        expectedStatus,
        actualStatus: result.status,
        pass,
        expectedCitations: supporting,
        actualCitations: result.citations,
        retrieved,
        missingEvidence,
      };
    },
  );
  return {
    passed: cases.filter((item) => item.pass).length,
    total: cases.length,
    recallAtK: { found, expected, value: expected ? found / expected : 0 },
    cases,
  };
}

/** Run both retrieval policies against the identical synthetic cases. The denominator for
 * micro-averaged recall is the number of question/document relevance judgments. */
export function evaluateEvidence(run = runEvidence) {
  return {
    k: evidenceRecallDepth,
    caseCount: evidenceTrials.length,
    modes: {
      keyword: evaluateEvidenceMode("keyword", run),
      hybrid: evaluateEvidenceMode("hybrid", run),
    },
  };
}
