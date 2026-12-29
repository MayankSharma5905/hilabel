import { readFile, route } from "@/lib/http";
import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import { AppError, transcribe } from "@/lib/sarvam";

export const POST = route(async (req) => {
  const { form, bytes, type } = await readFile(req, "audio", /^(audio|video)\/(webm|mp4|ogg)$/, 3_000_000);
  const language = form.get("language") as LanguageCode;
  if (!LANGUAGE_CODES.includes(language)) throw new AppError(400, "The language is not supported.");
  return Response.json({ text: await transcribe(bytes, type, language) });
});
