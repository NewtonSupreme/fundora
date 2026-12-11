// Small HTTP helpers shared by the KYC routes.

import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export const readBody = (req: IncomingMessage, limit = 256 * 1024) =>
  new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limit) reject(new HttpError(413, "body too large"));
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });

export async function readJson<T>(req: IncomingMessage, limit?: number): Promise<T> {
  try {
    return JSON.parse((await readBody(req, limit)).toString("utf8") || "{}") as T;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "body is not valid JSON");
  }
}

export const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
};

export type Middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => void | Promise<void>;

/** Sends an error as JSON; server-side failures are logged and not detailed to the client. */
export function fail(res: ServerResponse, e: unknown, what = "verification provider unavailable") {
  const status = e instanceof HttpError ? e.status : 500;
  if (status >= 500) console.error("[kyc]", e instanceof Error ? e.message : e);
  send(res, status, { error: status >= 500 ? what : (e as Error).message });
}
