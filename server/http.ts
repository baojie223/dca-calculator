export const SIMULATE_ROUTE = "/api/simulate";
const TEXT = "text/plain; charset=utf-8";

export function respond(body: BodyInit | null, status = 200, contentType = TEXT, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Content-Type", contentType);
  responseHeaders.set("Cache-Control", "private, no-store");
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  return new Response(body, { status, headers: responseHeaders });
}

export function assetPath(path: string) {
  if (path === "/" || path === "/dca_calculator.html" || path === "/index.html") return "/index.html";
  if (/^\/assets\/[\w.-]+\.(js|css)$/.test(path) || /^\/echarts-(LICENSE|NOTICE)\.txt$/.test(path)) return path;
  return null;
}

export function assetType(path: string) {
  if (path.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (path.endsWith(".css")) return "text/css; charset=utf-8";
  if (path.endsWith(".txt")) return TEXT;
  return "text/html; charset=utf-8";
}
