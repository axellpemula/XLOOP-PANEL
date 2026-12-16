import { isIP } from "node:net";

/** Read a small JSON body without buffering an oversized request in full. */
export async function readLimitedJson(req: Request, maxBytes: number): Promise<unknown | null> {
  const declaredLength = req.headers.get("content-length");
  if (declaredLength !== null) {
    const length = Number(declaredLength);
    if (Number.isFinite(length) && length > maxBytes) return null;
  }

  if (!req.body || !Number.isSafeInteger(maxBytes) || maxBytes < 0) return null;

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

/**
 * Use only the client IP supplied by a trusted ingress that overwrites x-real-ip.
 * Do not trust x-forwarded-for: clients can prepend arbitrary values to it.
 */
export function getClientIp(req: Request): string {
  const ip = req.headers.get("x-real-ip")?.trim() ?? "";
  return isIP(ip) ? ip : "unknown";
}
