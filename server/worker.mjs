import { api } from "./workbench.ts";
import { evidenceApi } from "./evidence.ts";
import { replayPage } from "./replays.ts";
import { serveAsset } from "./static.ts";
import { sharedDecisionAsset } from "../scripts/decision-panel.mjs";

export function createWorker(assets, examples, clientVersion) {
  return {
    async fetch(request) {
      const url = new URL(request.url);
      const path = url.pathname;
      if (path.startsWith("/api/v1/evidence/")) return evidenceApi(request);
      if (path.startsWith("/api/")) return api(request);
      const reading = request.method === "GET" || request.method === "HEAD";
      let variant =
        url.searchParams.has("evidence") && reading
          ? await sharedDecisionAsset(url, assets)
          : undefined;
      if (
        reading &&
        url.searchParams.has("compare") &&
        Object.hasOwn(examples, path)
      )
        variant = await replayPage(
          url,
          variant ?? assets[path],
          examples[path],
        );
      return serveAsset(
        request,
        assets,
        assets["/404.html"],
        clientVersion,
        variant,
      );
    },
  };
}
