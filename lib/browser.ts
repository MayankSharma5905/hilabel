import type { ScanResponse } from "./schemas";

/** Browser-only helpers: server calls, photo shrinking, audio playback. */
export async function post<T>(path: string, body: FormData | object): Promise<T> {
  const res = await send(path, body);
  return res.json() as Promise<T>;
}

async function send(path: string, body: FormData | object): Promise<Response> {
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: form ? undefined : { "Content-Type": "application/json" },
      body: form ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Something went wrong. Please try again.");
  }
  return res;
}

const MAX_SIDE = 2200;
// Half the upload of 0.88 with nearly the same text read; big uploads timed out on mobile data.
const JPEG_QUALITY = 0.7;
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff"; // JPEG has no transparency; without this, clear areas turn black.
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", JPEG_QUALITY));
    if (!blob) throw new Error();
    return blob;
  } catch {
    throw new Error("This photo could not be opened. Please try another one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
let player: HTMLAudioElement | undefined;
let latest = 0;

/** Call inside a tap. Phones only allow later playback on an element first played by a tap. */
export function unlockAudio() {
  if (player) return;
  player = new Audio(SILENCE);
  player.play().catch(() => {});
}

export function stopSpeaking() {
  latest++;
  player?.pause();
}

/** Resolves when speech ends, is stopped, or is replaced by newer speech. True only if it was heard to the end. */
export async function speakAloud(text: string, language: string): Promise<boolean> {
  stopSpeaking();
  const mine = latest;
  const blob = await (await send("/api/speak", { text, language })).blob();
  if (mine !== latest) return false;
  const url = URL.createObjectURL(blob);
  const audio = (player ??= new Audio());
  try {
    await new Promise<void>((done, fail) => {
      audio.onended = audio.onpause = () => done();
      audio.onerror = () => fail(new Error("The audio could not be played. You can read the answer instead."));
      audio.src = url;
      audio.play().catch((e: Error) =>
        e.name === "AbortError" ? done() : fail(new Error("Tap Listen to hear the answer.")));
    });
  } finally {
    URL.revokeObjectURL(url);
  }
  return mine === latest;
}

/** Reads up to four photos of one packet and joins their text. */
export async function readPhotos(files: File[]): Promise<ScanResponse> {
  const results = await Promise.all(files.slice(0, 4).map(async (file) => {
    const form = new FormData();
    form.append("photo", await shrinkPhoto(file), "label.jpg");
    return post<ScanResponse>("/api/scan", form);
  }));
  return { text: results.map((r) => r.text).join("\n\n"), unclear: results.some((r) => r.unclear), doubts: results.flatMap((r) => r.doubts) };
}
