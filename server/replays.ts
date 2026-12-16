type PaperPage = { text: string; mime: string; etag: string };
type Replay = { clock: string; workspace: string; trace: string };
type Comparison = {
  comparison: string;
  runs: Record<string, Replay>;
};

/** Select only prebuilt examples. Never interpolate a URL value in the document. */
export async function replayPage(
  url: URL,
  page: PaperPage,
  examples: Record<string, Comparison>,
): Promise<PaperPage> {
  const selections = url.searchParams.getAll("compare");
  if (selections.length !== 1 || !Object.hasOwn(examples, selections[0]))
    return page;
  const { comparison } = examples[selections[0]];
  // Browsing another comparison must not change the evidence under review.
  // Older links use a single topic and cutoff for both panels.
  const finding = url.searchParams.getAll("finding");
  const key = finding.length ? finding[0] : selections[0];
  const ids = url.searchParams.getAll("replay");
  const run =
    finding.length <= 1 &&
    Object.hasOwn(examples, key) &&
    ids.length === 1 &&
    Object.hasOwn(examples[key].runs, ids[0])
      ? examples[key].runs[ids[0]]
      : undefined;
  const fragments: Record<string, string> = { comparison, ...run };
  const text = page.text.replace(
    /<!--pt-(clock|workspace|trace|comparison)-->[\s\S]*?<!--\/pt-\1-->/g,
    (original, name) => fragments[name] ?? original,
  );
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
  const etag =
    '"' +
    Array.from(digest.subarray(0, 12), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("") +
    '"';
  return { text, mime: page.mime, etag };
}
