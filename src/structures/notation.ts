/** A single indexed identifier, with the same MathML and TeX annotation as the compiled page formulas. */
export function indexedNotation(symbol: "V" | "n", id: number): string {
  return `<span class="tex-inline"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><msub><mi>${symbol}</mi><mn>${id}</mn></msub></mrow><annotation encoding="application/x-tex">${symbol}_{${id}}</annotation></semantics></math></span>`;
}

export const versionNotation = (id: number) => indexedNotation("V", id);

export function versionText(id: number): string {
  return (
    "𝑉" + String(id).replace(/\d/g, (digit) => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)])
  );
}

export function nodeSpeech(id: number | null): string {
  return id === null ? "null" : `n subscript ${id}`;
}

export function readNodeNotation(): readonly string[] {
  const template =
    document.querySelector<HTMLTemplateElement>("#cy-node-notation")!;
  return Array.from(template.content.children, (node) => node.outerHTML);
}
