import { readJson, route } from "@/lib/http";
import { speak } from "@/lib/sarvam";
import { SpeakRequest } from "@/lib/schemas";

export const POST = route(async (req) => {
  const { text, language } = await readJson(req, SpeakRequest);
  return new Response(new Uint8Array(await speak(text, language)), {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
  });
});
