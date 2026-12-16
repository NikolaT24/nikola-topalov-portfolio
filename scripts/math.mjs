import katex from "katex";

/** Compile fixed editorial LaTeX while generating the pages. The browser receives native math and its TeX annotation. */
function formula(parts, displayMode) {
  if (parts.raw.length !== 1)
    throw new TypeError("Formulas must be static LaTeX literals.");
  return typeset(parts.raw[0], displayMode);
}

export function typeset(tex, displayMode = false) {
  const math = katex.renderToString(tex, {
    displayMode,
    output: "mathml",
    strict: "error",
    throwOnError: true,
    trust: false,
  });
  // MathML Core browsers use the Unicode math alphabet for double-struck letters.
  return math
    .replace(
      '<span class="katex">',
      displayMode ? '<span class="tex-display">' : '<span class="tex-inline">',
    )
    .replace('<mi mathvariant="double-struck">E</mi>', "<mi>𝔼</mi>");
}

export const inline = (parts) => formula(parts, false);
export const display = (parts) => formula(parts, true);
