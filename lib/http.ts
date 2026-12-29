import type { z } from "zod";
import { AppError, toAppError } from "./sarvam";

/** Wraps a route so that every failure becomes { error } with a sensible status. */
export function route(handler: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await handler(req);
    } catch (error) {
      const { status, message } = toAppError(error);
      return Response.json({ error: message }, { status });
    }
  };
}

async function readLimited(req: Request, maxBytes: number): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (req.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maxBytes) throw new AppError(413, "That is too large. Please send something smaller.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJson<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const body = await readLimited(req, 300_000);
  try {
    return schema.parse(JSON.parse(body.toString("utf8")));
  } catch {
    throw new AppError(400, "The request was not valid.");
  }
}

export async function readFile(req: Request, field: string, types: RegExp, maxBytes: number) {
  const body = await readLimited(req, maxBytes);
  const form = await new Response(new Uint8Array(body), { headers: { "Content-Type": req.headers.get("content-type") ?? "" } })
    .formData()
    .catch(() => { throw new AppError(400, "The request was not valid."); });
  const file = form.get(field);
  if (!(file instanceof File) || file.size === 0) throw new AppError(400, "No file was received.");
  const type = file.type.split(";")[0];
  if (!types.test(type)) throw new AppError(415, "That file type is not supported.");
  return { form, type, bytes: Buffer.from(await file.arrayBuffer()) };
}
