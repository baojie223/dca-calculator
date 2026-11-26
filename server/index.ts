import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { assetPath, assetType, respond } from "./http";
import { handleLocalApi, send } from "./local-api";

const host = "127.0.0.1";
const port = Number(process.env.DCA_PORT || 4318);
const web = new URL("../web/", import.meta.url);
const localHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i;

createServer(async (request, response) => {
  if (!localHost.test(request.headers.host ?? "")) return send(response, respond("此服务仅供本机访问。", 403));
  const pathname = request.url?.split("?")[0] || "/";
  if (pathname.startsWith("/api/")) return handleLocalApi(request, response);
  const head = request.method === "HEAD";
  if (request.method !== "GET" && !head) return send(response, respond(null, 405, undefined, { Allow: "GET, HEAD" }));
  const file = assetPath(pathname);
  if (!file) return send(response, respond(head ? null : "找不到页面。", 404));
  try {
    const body = await readFile(new URL(file.slice(1), web), "utf8");
    return send(response, respond(head ? null : body, 200, assetType(file)));
  } catch {
    return send(response, respond(head ? null : "找不到资源，请先构建项目。", 404));
  }
}).listen(port, host, () => console.log(`定投资产曲线计算器 http://${host}:${port}/`));
