import {
  evidenceSources,
  runEvidence,
  type EvidenceRequest,
} from "../src/evidence/model.ts";
import { evaluateEvidence } from "../src/evidence/evaluation.ts";

import {
  analyzeDecision,
  defaultDecisionMask,
} from "../src/evidence/decision.ts";

const evidenceBodyLimit = 4096;
// Every user sees the same labeled fixtures. Each deployed worker computes them once.
let evidenceEvaluationSnapshot: string | undefined;

function evidenceJSON(
  value: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return Response.json(value, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders,
    },
  });
}

function evidenceRequestBody(value: unknown): EvidenceRequest | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return;
  const input = value as Record<string, unknown>;
  if (
    Object.keys(input).some(
      (key) => !["query", "mode", "stage", "omit"].includes(key),
    )
  )
    return;
  if (
    typeof input.query !== "string" ||
    input.query.length > 300 ||
    !input.query.trim()
  )
    return;
  if (input.mode !== "keyword" && input.mode !== "hybrid") return;
  if (input.stage !== "before" && input.stage !== "after") return;
  if (
    input.omit !== undefined &&
    (typeof input.omit !== "string" ||
      !evidenceSources.some((doc) => doc.id === input.omit))
  )
    return;
  return {
    query: input.query.trim(),
    mode: input.mode,
    stage: input.stage,
    ...(typeof input.omit === "string" ? { omit: input.omit } : {}),
  };
}

async function readEvidenceBody(request: Request): Promise<string | Response> {
  const tooLarge = () =>
    evidenceJSON({ error: "Request body exceeds 4 KiB." }, 413);
  if (Number(request.headers.get("content-length")) > evidenceBodyLimit)
    return tooLarge();
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0,
    body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      bytes += value.byteLength;
      if (bytes > evidenceBodyLimit) {
        void reader.cancel().catch(() => undefined);
        return tooLarge();
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    void reader.cancel().catch(() => undefined);
    return evidenceJSON({ error: "Unable to read a UTF-8 request body." }, 400);
  } finally {
    reader.releaseLock();
  }
}

export async function evidenceApi(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/api/v1/evidence/decision") {
    if (!["GET", "HEAD"].includes(request.method)) {
      return evidenceJSON(
        { error: "Use GET or HEAD to read a decision." },
        405,
        { Allow: "GET, HEAD" },
      );
    }
    const masks = url.searchParams.getAll("mask");
    if (
      masks.length > 1 ||
      (masks.length === 1 && !/^(?:[0-9]|1[0-5])$/.test(masks[0]))
    ) {
      const bad = evidenceJSON(
        { error: "Choose an evidence mask from 0 to 15." },
        400,
      );
      return request.method === "HEAD" ? new Response(null, bad) : bad;
    }
    const mask = masks.length ? Number(masks[0]) : defaultDecisionMask;
    const headers = {
      "cache-control": "public, max-age=60",
      "content-type": "application/json",
      "x-content-type-options": "nosniff",
    };
    return request.method === "HEAD"
      ? new Response(null, { headers })
      : Response.json(analyzeDecision(mask), { headers });
  }
  if (path === "/api/v1/evidence/evaluation") {
    if (request.method !== "GET" && request.method !== "HEAD")
      return evidenceJSON(
        { error: "Use GET or HEAD to read the evaluation." },
        405,
        { Allow: "GET, HEAD" },
      );
    const headers = {
      "cache-control": "public, max-age=300",
      "content-type": "application/json",
      "x-content-type-options": "nosniff",
    };
    if (request.method === "HEAD") return new Response(null, { headers });
    evidenceEvaluationSnapshot ??= JSON.stringify(evaluateEvidence());
    return new Response(evidenceEvaluationSnapshot, { headers });
  }
  if (path !== "/api/v1/evidence/retrieve") {
    const response = evidenceJSON({ error: "Unknown evidence endpoint." }, 404);
    return request.method === "HEAD" ? new Response(null, response) : response;
  }
  if (request.method !== "POST") {
    const response = evidenceJSON(
      { error: "Use POST to query the evidence." },
      405,
      { Allow: "POST" },
    );
    return request.method === "HEAD" ? new Response(null, response) : response;
  }
  const mediaType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (mediaType !== "application/json")
    return evidenceJSON({ error: "Send an application/json body." }, 415);
  const body = await readEvidenceBody(request);
  if (body instanceof Response) return body;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return evidenceJSON({ error: "Invalid JSON." }, 400);
  }
  const query = evidenceRequestBody(parsed);
  if (!query)
    return evidenceJSON(
      {
        error:
          "Expected a 1–300 character query, mode (keyword or hybrid), stage (before or after), and an optional existing source ID in omit.",
      },
      422,
    );
  return evidenceJSON(runEvidence(query));
}
