import { parseSimulationInput, simulate } from "../shared/simulation.ts";
import { SIMULATE_ROUTE, respond } from "./http.ts";

const MAX_BYTES = 64 * 1024;
const JSON_TYPE = "application/json; charset=utf-8";

function json(value: unknown, status = 200, headers?: HeadersInit) {
  return respond(JSON.stringify(value), status, JSON_TYPE, headers);
}

export async function handleApi(request: Request) {
  if (new URL(request.url).pathname !== SIMULATE_ROUTE) return json({ error: "找不到接口。" }, 404);
  if (request.method !== "POST") return json({ error: "模拟接口使用 POST。" }, 405, { Allow: "POST" });
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "参数须使用 JSON 格式。" }, 415);
  }
  if (Number(request.headers.get("Content-Length")) > MAX_BYTES) return json({ error: "投入分段数据过大。" }, 413);

  const reader = request.body?.getReader();
  if (!reader) return json({ error: "缺少模拟参数。" }, 400);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > MAX_BYTES) {
        void reader.cancel().catch(() => undefined);
        return json({ error: "投入分段数据过大。" }, 413);
      }
      text += decoder.decode(part.value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    return json({ error: "无法读取模拟参数。" }, 400);
  } finally {
    reader.releaseLock();
  }

  try {
    return json(simulate(parseSimulationInput(JSON.parse(text))));
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: "模拟参数不是有效的 JSON。" }, 400);
    if (error instanceof RangeError) return json({ error: error.message }, 400);
    return json({ error: "本次模拟失败，请重试。" }, 500);
  }
}
