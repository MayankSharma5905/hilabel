import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Test mode (npm run dev:test) saves each Sarvam answer in .test-cache and uses it again, so repeated checks are free.
 * It never runs in a production build. Use it with test data only: the saved answers can mention health issues.
 */
const ON = process.env.SARVAM_TEST_CACHE === "1" && process.env.NODE_ENV !== "production";
const FOLDER = ".test-cache";
const running = new Map<string, Promise<unknown>>();

/** `request` must hold everything that affects the answer, so that a changed prompt or photo asks Sarvam again. */
export function reuse<T>(request: unknown, call: () => Promise<T>): Promise<T> {
  if (!ON) return call();
  const key = createHash("sha256").update(JSON.stringify(request)).digest("hex");
  const file = join(process.cwd(), FOLDER, `${key}.json`);
  const load = async () => {
    try {
      const saved = JSON.parse(await readFile(file, "utf8")) as T;
      console.log("[test mode] saved answer used, no credit spent");
      return saved;
    } catch { /* not saved yet */ }
    console.log("[test mode] asking Sarvam, uses credit");
    const answer = await call(); // A failure is not saved.
    await mkdir(join(process.cwd(), FOLDER), { recursive: true });
    await writeFile(file, JSON.stringify(answer));
    return answer;
  };
  const current = (running.get(key) as Promise<T> | undefined) ?? load().finally(() => running.delete(key));
  running.set(key, current);
  return current;
}
