export type Asset = { mime: string; etag: string } & (
  | { text: string }
  | { bytes: string }
  | {
      parts: (
        { bytes: string } | { route: string; start?: number; end?: number }
      )[];
    }
);
const earlierCovers: Readonly<Record<string, string>> = {
  "/media/geometry-small.webp": "/media/prints/geometry-engine.svg",
  "/media/geometry-cover.webp": "/media/prints/geometry-engine.svg",
  "/media/event-small.webp": "/media/prints/eventy.svg",
  "/media/event-cover.webp": "/media/prints/eventy.svg",
};
// LinkedIn can open profile links in its own mobile browser. Keep that first
// visit script-free. Visitors can explicitly choose the interactive site.
function mobileLinkedInEntry(request: Request, url: URL): boolean {
  // A shared technical-map route needs the interactive homepage.
  if (url.searchParams.get("view") === "full" || url.searchParams.has("route"))
    return false;
  const agent = request.headers.get("user-agent") || "";
  if (!/Android|iPhone|iPad|Mobile/i.test(agent)) return false;
  const referrer = request.headers.get("referer");
  if (referrer) {
    try {
      const source = new URL(referrer);
      if (source.origin === url.origin) return false;
      if (/(^|\.)linkedin\.com$|^lnkd\.in$/i.test(source.hostname)) return true;
    } catch {
      // A malformed referrer is not evidence that the visit is from LinkedIn.
    }
  }
  return /\bLinkedIn(?:App)?\b/i.test(agent);
}

/** PDF readers can request a single byte window while opening or seeking a document. */
function pdfResponse(
  request: Request,
  bytes: string,
  headers: Record<string, string>,
): Response {
  const size =
    (bytes.length / 4) * 3 -
    (bytes.endsWith("==") ? 2 : bytes.endsWith("=") ? 1 : 0);
  headers["accept-ranges"] = "bytes";
  headers["content-length"] = String(size);
  if (request.method === "HEAD") return new Response(null, { headers });

  const range = /^bytes=(\d*)-(\d*)$/i.exec(
    request.headers.get("range")?.trim() || "",
  );
  const ifRange = request.headers.get("if-range");
  if (
    range &&
    (range[1] || range[2]) &&
    (!ifRange || ifRange === headers.etag)
  ) {
    const start = range[1]
      ? Number(range[1])
      : Math.max(0, size - Number(range[2]));
    const end =
      range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      headers["content-range"] = "bytes */" + size;
      headers["content-length"] = "0";
      return new Response(null, { status: 416, headers });
    }
    headers["content-range"] = `bytes ${start}-${end}/${size}`;
    headers["content-length"] = String(end - start + 1);
    return new Response(decode(bytes).subarray(start, end + 1), {
      status: 206,
      headers,
    });
  }
  return new Response(decode(bytes), { headers });
}

function decode(encoded: string) {
  return Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
}

export function serveAsset(
  request: Request,
  files: Readonly<Record<string, Asset>>,
  missing: Asset,
  clientVersion?: string,
  documentVariant?: Asset,
): Response {
  const url = new URL(request.url);
  if (!["GET", "HEAD"].includes(request.method))
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  // Old shared links retain their query and browser fragment. Only redirect
  // to a published English page, never to an arbitrary URL supplied in the path.
  if (url.pathname === "/bg" || url.pathname.startsWith("/bg/")) {
    const path = url.pathname.slice(3) || "/";
    const target = path.endsWith("/") ? path : path + "/";
    if (
      !target.startsWith("/de/") &&
      Object.hasOwn(files, target) &&
      files[target].mime.startsWith("text/html")
    ) {
      url.pathname = target;
      return Response.redirect(url.href, 308);
    }
  }
  if (
    url.pathname !== "/" &&
    !url.pathname.endsWith("/") &&
    Object.hasOwn(files, url.pathname + "/")
  ) {
    return Response.redirect(
      new URL(url.pathname + "/" + url.search, url).href,
      308,
    );
  }
  const isHomepage = /^\/(?:de\/)?$/.test(url.pathname);
  const linkedInPath = url.pathname + "linkedin/";
  if (
    isHomepage &&
    Object.hasOwn(files, linkedInPath) &&
    mobileLinkedInEntry(request, url)
  ) {
    const target = new URL(url);
    target.pathname = linkedInPath;
    return new Response(null, {
      status: 302,
      headers: {
        location: target.href,
        vary: "User-Agent, Referer",
        "cache-control": "private, no-store",
      },
    });
  }
  const cover = earlierCovers[url.pathname];
  if (cover && Object.hasOwn(files, cover))
    return Response.redirect(new URL(cover, url).href, 301);
  const tagged =
    /^\/client\/([0-9a-f]{16})(\/(?:js\/[a-z0-9/-]+\.js|[a-z][a-z-]*\.css))$/.exec(
      url.pathname,
    );
  const target = tagged && clientVersion ? tagged[2] : url.pathname;
  const language = /^\/de(?:\/|$)/.test(url.pathname) ? "de" : "en";
  const errorPage = language === "de" ? "/de/404.html" : "/404.html";
  const exists = target !== errorPage && Object.hasOwn(files, target);
  if (exists && tagged && clientVersion && tagged[1] !== clientVersion) {
    return new Response(null, {
      status: 307,
      headers: {
        location: new URL("/client/" + clientVersion + target + url.search, url)
          .href,
        "cache-control": "no-store",
      },
    });
  }
  const item = exists
    ? (documentVariant ?? files[target])
    : files[errorPage] || missing;
  const headers: Record<string, string> = {
    "content-type": item.mime,
    etag: item.etag,
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "cache-control":
      exists && tagged && clientVersion
        ? "public, max-age=31536000, immutable"
        : exists &&
            (item.mime.includes("javascript") || item.mime.includes("css"))
          ? "no-cache"
          : exists && !item.mime.includes("text/html")
            ? "public, max-age=3600, must-revalidate"
            : "no-cache",
    "permissions-policy": "camera=(), microphone=(), geolocation=()",
    "content-security-policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'",
  };
  if (
    exists &&
    (target === "/accentmirror/" || target === "/de/accentmirror/")
  ) {
    headers["permissions-policy"] =
      "camera=(), microphone=(self), geolocation=()";
    headers["content-security-policy"] +=
      "; media-src 'self' blob:; worker-src 'self'";
  }
  if (isHomepage) headers.vary = "User-Agent, Referer";
  if (item.mime.includes("text/html")) headers["content-language"] = language;
  const download = exists && target.startsWith("/downloads/");
  const pdf = download && item.mime === "application/pdf";
  // Previously saved links and palette downloads have stable URLs. Revalidate
  // them so a returning visitor gets the current file after a release.
  if (download && !url.searchParams.get("v"))
    headers["cache-control"] = "no-cache";
  if (download) {
    const source =
      "text" in item && /\.(?:java|cpp|py|patch|json)$/.test(target);
    const preview =
      (pdf || source) && url.searchParams.get("view") === "inline";
    if (preview && source)
      headers["content-type"] = "text/plain; charset=utf-8";
    const disposition = preview ? "inline" : "attachment";
    headers["content-disposition"] =
      disposition + '; filename="' + target.split("/").pop() + '"';
  }
  const candidates = request.headers
    .get("if-none-match")
    ?.split(",")
    .map((t) => t.trim().replace(/^W\//, ""));
  if (exists && (candidates?.includes(item.etag) || candidates?.includes("*")))
    return new Response(null, { status: 304, headers });
  if (pdf && "bytes" in item) return pdfResponse(request, item.bytes, headers);
  const status = exists ? 200 : 404;
  if (request.method === "HEAD") return new Response(null, { status, headers });
  if ("parts" in item) {
    const cache = new Map<string, Uint8Array<ArrayBuffer>>();
    const chunks = item.parts.map((part) => {
      if ("bytes" in part) return decode(part.bytes);
      const asset = files[part.route];
      if (!asset || "parts" in asset) throw Error("Missing archive segment");
      let data = cache.get(part.route);
      if (!data) {
        data =
          "text" in asset
            ? new TextEncoder().encode(asset.text)
            : decode(asset.bytes);
        cache.set(part.route, data);
      }
      return data.subarray(part.start, part.end);
    });
    return new Response(new Blob(chunks), { status, headers });
  }
  return new Response("text" in item ? item.text : decode(item.bytes), {
    status,
    headers,
  });
}
