import { readJson, route } from "@/lib/http";
import { STRUCTURE_LABEL } from "@/lib/prompts";
import { AppError, extractJson } from "@/lib/sarvam";
import { hasListHeading } from "@/lib/sections";
import { StructureRequest, StructuredLabel, type Label } from "@/lib/schemas";

const strings = { type: "array", items: { type: "string" } };
const amount = { type: ["number", "null"] };
const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const SHAPE = object({
  isFoodLabel: { type: "boolean" },
  product: object({ name: { type: ["string", "null"] }, foods: { type: "array", items: object({ name: { type: "string" }, words: strings }) } }),
  ingredients: strings,
  mayContain: strings,
  nutrition: object({
    basis: { type: "string", enum: ["per_100g", "per_100ml", "per_serving", "unknown"] },
    totalSugarsG: amount, saturatedFatG: amount, transFatG: amount, sodiumMg: amount,
  }),
});

export const POST = route(async (req) => {
  const { text, product } = await readJson(req, StructureRequest);
  const result = await extractJson("gemma4", StructuredLabel, SHAPE, STRUCTURE_LABEL, product ? `Product name given by the user: ${product}\n\nLabel text:\n${text}` : text);
  if (!result.isFoodLabel) throw new AppError(422, "This does not look like a food label. Please photograph the ingredient list.");
  // The model may take the product name as the list. Without a heading, one item is not a list.
  if (result.ingredients.length <= 1 && !hasListHeading(text)) result.ingredients = [];
  // A name that is not printed was guessed, perhaps from the ingredients, and would make the check meaningless.
  const printed = (result.product.name ?? "").match(/[\p{L}\p{M}]{3,}/gu) ?? [];
  if (product) result.product.name = product;
  else if (!printed.length || !printed.every((w) => text.toLowerCase().includes(w.toLowerCase()))) result.product = { name: null, foods: [] };
  result.product.foods = result.product.foods.filter((f) => f.name.trim()).slice(0, 3);
  // More than 100 g in 100 g, or more sodium than pure salt holds, means a misread table.
  const n = result.nutrition;
  for (const key of ["totalSugarsG", "saturatedFatG", "transFatG"] as const) if ((n[key] ?? 0) > 100) n[key] = null;
  if ((n.sodiumMg ?? 0) > 40_000) n.sodiumMg = null;
  return Response.json({ ...result, text } satisfies Label);
});
