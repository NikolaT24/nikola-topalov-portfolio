export function get<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error("Missing interface element: " + selector);
  return element;
}
export function all<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}
export function announce(node: Element, value: string): void {
  node.textContent = value;
}

/** Show version indices without interpreting translated text as HTML. */
export function versionText(node: Element, text: string) {
  node.replaceChildren();
  for (const part of text.split(/(\bv[12]\b)/g)) {
    if (part === "v1" || part === "v2") {
      const symbol = document.createElement("var");
      const index = document.createElement("sub");
      symbol.textContent = "v";
      index.textContent = part[1];
      node.append(symbol, index);
    } else node.append(part);
  }
}
