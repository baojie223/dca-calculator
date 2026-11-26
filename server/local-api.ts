import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { handleApi } from "./api.ts";
import { respond } from "./http.ts";

export async function send(response: ServerResponse, result: Response) {
  response.writeHead(result.status, Object.fromEntries(result.headers));
  response.end(result.body ? Buffer.from(await result.arrayBuffer()) : undefined);
}

export async function handleLocalApi(request: IncomingMessage, response: ServerResponse) {
  try {
    const path = request.url ?? "/api/";
    const url = new URL(path.startsWith("/") && !path.startsWith("//") ? path : "/api/", "http://127.0.0.1");
    const method = request.method ?? "GET";
    const headers = new Headers();
    for (const name of ["content-type", "content-length"] as const) {
      const value = request.headers[name];
      if (typeof value === "string") headers.set(name, value);
    }
    const init: RequestInit & { duplex?: "half" } = { method, headers };
    if (method === "POST") {
      init.body = Readable.toWeb(request) as ReadableStream<Uint8Array>;
      init.duplex = "half";
    }
    await send(response, await handleApi(new Request(url, init)));
  } catch {
    if (!response.headersSent) await send(response, respond("无法处理模拟请求。", 500));
  }
}
