import { SarvamAIClient, SarvamAIError, SarvamAITimeoutError } from "sarvamai";
import type { z } from "zod";
import { tablesToText } from "./agreement";
import { getLanguage, type LanguageCode } from "./languages";
import { READ_LABEL } from "./prompts";
import { parseModelJson, type Turn } from "./schemas";
import { reuse } from "./testCache";

/** The only file that talks to Sarvam. Never log label text, audio, health issues or replies here. */
let cached: SarvamAIClient | undefined;
function client() {
  const apiSubscriptionKey = process.env.SARVAM_API_KEY;
  if (!apiSubscriptionKey) throw new AppError(500, "The server has no Sarvam key. Add SARVAM_API_KEY to .env and restart.");
  return (cached ??= new SarvamAIClient({ apiSubscriptionKey }));
}
const OPTIONS = { timeoutInSeconds: 30, maxRetries: 1 };
/** Photos upload slowly on mobile data. Stays under the 60 seconds the scan route allows. */
const PHOTO_OPTIONS = { timeoutInSeconds: 50, maxRetries: 0 };

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type ChatRequest = Parameters<SarvamAIClient["chat"]["completionsV2"]>[0];
type Message = ChatRequest["messages"][number];

function complete(request: Omit<ChatRequest, "stream">, options = OPTIONS, attempt = 0): Promise<string> {
  return reuse(["chat", request, attempt], () => ask(request, options));
}

async function ask(request: Omit<ChatRequest, "stream">, options: typeof OPTIONS): Promise<string> {
  const res = await client().chat.completionsV2({ ...request, stream: false } as ChatRequest & { stream?: false }, options);
  const choice = res.choices[0];
  const content = choice?.message.content?.trim();
  if (!content) throw new AppError(502, "The assistant gave an empty answer. Please try again.");
  if (choice.finish_reason === "length") throw new AppError(502, "The answer was cut off. Please try again.");
  return content;
}

export type JsonModel = "gemma4" | "sarvam-105b-conversations";

/**
 * Asks for JSON in a fixed shape, checks it, and retries once if it is cut off or does not fit.
 * sarvam-105b is not used: with a JSON schema it often returned empty lists or broken JSON in our tests.
 */
export async function extractJson<T>(model: JsonModel, schema: z.ZodType<T>, jsonSchema: Record<string, unknown>, system: string, user: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const content = await complete({
        model, temperature: 0, max_tokens: 6000,
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        response_format: { type: "json_schema", json_schema: { name: "result", strict: true, schema: jsonSchema } },
      }, OPTIONS, attempt);
      return parseModelJson(schema, content);
    } catch (error) {
      if (error instanceof SarvamAIError) throw error; // The SDK has already retried.
      if (attempt === 1) throw new AppError(502, "The assistant's answer could not be read. Please try again.");
    }
  }
}

export function converse(system: string, turns: Turn[]): Promise<string> {
  return complete({
    model: "sarvam-105b-conversations", temperature: 0.3, max_tokens: 1000,
    messages: [{ role: "system", content: system }, ...turns],
  });
}

export type Reader = "glm" | "gemma" | "docai";
export type LabelImage = { bytes: Buffer; type: string };

/** The app uses glm and checks it against gemma. Compare all three on real photos with: npm run compare */
export function readLabel(image: LabelImage, reader: Reader): Promise<string> {
  return reader === "docai" ? readWithDocAi(image) : readWithVision(image, reader);
}

function readWithVision({ bytes, type }: LabelImage, reader: "glm" | "gemma") {
  return complete({
    ...(reader === "glm" ? { model: "glm5.3-flash" as const, reasoning_effort: "low" as const } : { model: "gemma4" as const }),
    temperature: 0, max_tokens: 6000,
    messages: [{
      role: "user",
      content: [
        { type: "text", text: READ_LABEL },
        { type: "image_url", image_url: { url: `data:${type};base64,${bytes.toString("base64")}` } },
      ],
    }],
  }, PHOTO_OPTIONS);
}

async function readWithDocAi({ bytes, type }: LabelImage) {
  const { docAi } = client();
  const file = { data: bytes, filename: `label.${type === "image/png" ? "png" : "jpg"}`, contentType: type };
  const { job_id } = await docAi.parse({ file: [file], output_format: "md" } as Parameters<typeof docAi.parse>[0], OPTIONS);
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
    const { status } = await docAi.getStatus(job_id, {}, OPTIONS);
    if (status === "pending" || status === "running") continue;
    if (status !== "completed") break;
    const result = (await docAi.getResults(job_id, {}, OPTIONS)) as {
      documents?: { pages?: { blocks?: { text?: string; layout_tag?: string }[] }[] }[];
    };
    const text = (result.documents ?? []).flatMap((d) => d.pages ?? []).flatMap((p) => p.blocks ?? [])
      .filter((b) => b.layout_tag !== "image") // These describe the picture instead of reading it.
      .map((b) => b.text ?? "").join("\n");
    return tablesToText(text).trim() || "[unclear]";
  }
  throw new AppError(502, "The label could not be read. Please try another photo.");
}

export async function transcribe(audio: Buffer, type: string, language: LanguageCode): Promise<string> {
  const filename = type.includes("mp4") ? "speech.mp4" : type.includes("ogg") ? "speech.ogg" : "speech.webm";
  return reuse(["transcribe", audio.toString("base64"), language], async () => {
    const res = await client().speechToText.transcribe(
      { file: { data: audio, filename, contentType: type }, model: "saaras:v4", mode: "transcribe", language_code: language }, OPTIONS);
    return res.transcript.trim();
  });
}

const MAX_SPEECH = 2500;
export async function speak(text: string, language: LanguageCode): Promise<Buffer> {
  let spoken = text.replace(/[*_#`>]/g, "");
  if (spoken.length > MAX_SPEECH) {
    spoken = spoken.slice(0, MAX_SPEECH);
    const end = Math.max(...[".", "।", "?", "!"].map((c) => spoken.lastIndexOf(c)));
    if (end > 0) spoken = spoken.slice(0, end + 1);
  }
  // Newer voices are missing from the SDK's type list, though the API accepts them.
  type Speaker = NonNullable<Parameters<SarvamAIClient["textToSpeech"]["convert"]>[0]["speaker"]>;
  const request = { text: spoken, language_code: language, model: "bulbul:v4-flash" as const, speaker: getLanguage(language).speaker as Speaker, output_audio_codec: "mp3" as const };
  const audio = await reuse(["speak", request], async () => {
    const res = await client().textToSpeech.convert(request, OPTIONS);
    if (!res.audios[0]) throw new AppError(502, "No audio was made. You can read the answer instead.");
    return res.audios[0];
  });
  return Buffer.from(audio, "base64");
}

/** Turns any failure into a message for the user, logging only the status code. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof SarvamAITimeoutError) {
    console.error("Sarvam request timed out");
    return new AppError(504, "This is taking too long. Your internet may be slow. Please try again.");
  }
  if (error instanceof SarvamAIError) {
    const code = error.statusCode;
    console.error("Sarvam request failed, status:", code ?? "none");
    if (code === 402) return new AppError(402, "The app has run out of Sarvam credit. Please tell the owner.");
    if (code === 429) return new AppError(429, "Too many people are using the app. Please wait a minute and try again.");
    if (code === 401 || code === 403) return new AppError(500, "The Sarvam key was not accepted. Please tell the owner.");
    return new AppError(502, "The assistant is not responding. Please try again.");
  }
  console.error("Unexpected error:", error instanceof Error ? error.name : "unknown");
  return new AppError(500, "Something went wrong. Please try again.");
}
