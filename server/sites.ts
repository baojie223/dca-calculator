import { handleApi } from "./api";
import { assetPath, assetType, respond } from "./http";

declare const SITE_ASSETS: Record<string, string>;

export default {
  fetch(request: Request) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/api/")) return handleApi(request);
    const head = request.method === "HEAD";
    if (request.method !== "GET" && !head) return respond(null, 405, undefined, { Allow: "GET, HEAD" });
    const file = assetPath(pathname);
    if (!file || !Object.hasOwn(SITE_ASSETS, file)) return respond(head ? null : "找不到页面。", 404);
    return respond(head ? null : SITE_ASSETS[file], 200, assetType(file));
  },
};
