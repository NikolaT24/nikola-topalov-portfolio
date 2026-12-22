import { projectPath } from "../src/catalog.ts";
import { works } from "./exhibition.mjs";
import { escape } from "./layout.mjs";

// Keep the reading order in sync with the homepage, including Paper Trail.
export function projectNavigation(id) {
  const index = works.findIndex((work) => work.id === id);
  if (index === -1) throw new Error("Missing project in gallery: " + id);
  const next = works[(index + 1) % works.length];
  return `<nav class="next-work" aria-label="Projects"><a class="text-link" href="/#work">All projects</a><a href="${projectPath(next.id)}"><span class="muted">Next project</span> <span lang="en" translate="no">${escape(next.title)}</span></a></nav>`;
}
