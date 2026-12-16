export function exactKeys(
  item: unknown,
  keys: readonly string[],
): item is Record<string, unknown> {
  return (
    item !== null &&
    typeof item === "object" &&
    !Array.isArray(item) &&
    Object.keys(item).length === keys.length &&
    keys.every((key) => Object.hasOwn(item, key))
  );
}

export class CitationMismatch extends Error {
  readonly field: "id" | "quote";
  constructor(field: "id" | "quote") {
    super(
      field === "id"
        ? "Unexpected or duplicate model citation."
        : "Model citation must quote the full source text verbatim.",
    );
    this.field = field;
  }
}

/** Return the verified quotes, or null when the model explicitly abstains. */
export function verifiedQuotes(
  raw: unknown,
  requiredIds: readonly string[],
  passages: readonly { id: string; text: string }[],
): { id: string; quote: string }[] | null {
  if (!exactKeys(raw, ["decision", "evidence"]) || !Array.isArray(raw.evidence))
    throw new Error("Invalid model evidence format.");
  if (raw.decision === "insufficient" && raw.evidence.length === 0) return null;
  if (
    raw.decision !== "supported" ||
    !requiredIds.length ||
    raw.evidence.length !== requiredIds.length
  )
    throw new Error("Model did not supply the required evidence.");

  const missing = new Set(requiredIds);
  return raw.evidence.map((row: unknown) => {
    if (
      !exactKeys(row, ["id", "quote"]) ||
      typeof row.id !== "string" ||
      !missing.delete(row.id)
    )
      throw new CitationMismatch("id");
    const source = passages.find((passage) => passage.id === row.id);
    if (!source) throw new Error("Model citation refers to a missing source.");
    // A plausible excerpt can omit the quantity, scope or a negation.
    if (row.quote !== source.text) throw new CitationMismatch("quote");
    return { id: row.id, quote: row.quote };
  });
}
