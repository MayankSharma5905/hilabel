import { REFUSE_BELOW, compareReadings } from "@/lib/agreement";
import { readFile, route } from "@/lib/http";
import { AppError, readLabel } from "@/lib/sarvam";
import type { ScanResponse } from "@/lib/schemas";
import { hasUnreadIngredients } from "@/lib/sections";

export const maxDuration = 60;

/** One photo in, its text out, read by two readers and compared. The photo is never stored by this app. */
export const POST = route(async (req) => {
  const { bytes, type } = await readFile(req, "photo", /^image\/(jpeg|png)$/, 6_000_000);
  const [first, second] = await Promise.allSettled([
    readLabel({ bytes, type }, "glm"),
    readLabel({ bytes, type }, "gemma"),
  ]);
  if (first.status === "rejected") throw first.reason;
  const text = first.value;
  // Without a second reading nothing confirms the text, so the user is asked to check all of it.
  if (second.status === "rejected") return Response.json({ text, unclear: true, doubts: [] } satisfies ScanResponse);

  const { agreement, doubts } = compareReadings(text, second.value);
  if (agreement < REFUSE_BELOW) {
    throw new AppError(422, "This photo is not clear enough to read safely. Please take a closer, sharper photo in good light.");
  }
  return Response.json({ text, unclear: hasUnreadIngredients(text), doubts } satisfies ScanResponse);
});
