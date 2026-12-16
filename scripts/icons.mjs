const shapes = {
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx=".8"/><rect x="14" y="3" width="7" height="7" rx=".8"/><rect x="3" y="14" width="7" height="7" rx=".8"/><rect x="14" y="14" width="7" height="7" rx=".8"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  command:
    '<path d="M8 8h8v8H8zM8 8H5.5A2.5 2.5 0 1 1 8 5.5Zm8 0V5.5A2.5 2.5 0 1 1 18.5 8Zm0 8h2.5a2.5 2.5 0 1 1-2.5 2.5Zm-8 0v2.5A2.5 2.5 0 1 1 5.5 16Z"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  rotate: '<path d="M4.6 9a8 8 0 1 1 .8 8M3 5v5h5"/><path d="M9 12h6"/>',
  move: '<path d="M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  contact:
    '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H4v13h4"/>',
  terminal:
    '<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="m6 9 3 3-3 3m6 0h5"/>',
  person:
    '<circle cx="12" cy="7" r="3.5"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/>',
  mesh: '<path d="m12 2 9 6v9l-9 5-9-5V8Z M3 8l9 5 9-5m-9 5v9M12 2v11"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  menu: '<path d="M3 7h18M3 12h18M3 17h18"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  medal:
    '<circle cx="12" cy="15" r="6"/><path d="m5 2 4 8m5-1 4-7m-6 10 .8 1.8 2 .3-1.5 1.4.4 2-1.7-1-1.7 1 .3-2-1.4-1.4 2-.3z"/>',
  share:
    '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8 11 8-5m-8 7 8 5"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
  github:
    '<path d="M9 20c-4.3 1.2-4.3-2-6-2m12 4v-3.1a2.7 2.7 0 0 0-.8-2.1c2.8-.3 5.8-1.4 5.8-6.3a5 5 0 0 0-1.4-3.4 4.5 4.5 0 0 0-.1-3.4s-1.1-.4-3.6 1.3a12 12 0 0 0-6.5 0C5.9 3.3 4.8 3.7 4.8 3.7a4.5 4.5 0 0 0-.1 3.4 5 5 0 0 0-1.4 3.4c0 4.9 3 6 5.8 6.3a2.7 2.7 0 0 0-.8 2.1V22"/>',
  book: '<path d="M3 4h6a4 4 0 0 1 3 1.5A4 4 0 0 1 15 4h6v15h-6a4 4 0 0 0-3 1.5A4 4 0 0 0 9 19H3Z M12 6v14"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
};
export const icon = (name, cls = "") =>
  `<svg class="icon ${cls}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${shapes[name] ?? ""}</svg>`;
export const mark = `<svg aria-hidden="true" class="mark" viewBox="0 0 42 32" fill="none"><path fill="currentColor" d="M1 29V3h5.3l13.3 17.4V3H41v5.3h-7.9V29h-5.8V8.3h-2.4V29h-5.2L6.6 11.6V29Z"/></svg>`;
