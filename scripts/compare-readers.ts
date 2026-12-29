// Compares all label readers on the photos in samples/. Run: npm run compare
// Put the true text beside a photo (biscuit.jpg + biscuit.txt) to get a list of missed words.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { readLabel, type Reader } from "../lib/sarvam";

const words = (t: string) => new Set(t.toLowerCase().match(/[\p{L}\p{M}\p{N}.]+/gu) ?? []);
const photos = existsSync("samples") ? readdirSync("samples").filter((f) => /\.(jpe?g|png)$/i.test(f)) : [];
if (!photos.length) {
  console.log("No photos found. Add JPG or PNG label photos to the samples folder.");
  process.exit(1);
}
const jobs = photos.flatMap((photo) => (["glm", "gemma", "docai"] as Reader[]).map((reader) => ({ photo, reader })));
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { photo, reader } = job;
    const base = `samples/${photo.replace(/\.\w+$/, "")}`;
    const began = Date.now();
    try {
      const text = await readLabel({ bytes: readFileSync(`samples/${photo}`), type: /png$/i.test(photo) ? "image/png" : "image/jpeg" }, reader);
      writeFileSync(`${base}.${reader}.out`, text);
      let score = "no .txt to compare with";
      if (existsSync(`${base}.txt`)) {
        const truth = words(readFileSync(`${base}.txt`, "utf8"));
        const got = words(text);
        const missed = [...truth].filter((w) => !got.has(w));
        const added = [...got].filter((w) => !truth.has(w));
        score = `missed ${missed.length}/${truth.size}: ${missed.join(" ") || "none"} | added: ${added.join(" ") || "none"}`;
      }
      console.log(`${photo} ${reader} ${Date.now() - began}ms ${score}`);
    } catch (e) {
      console.log(`${photo} ${reader} FAILED ${(e as Error).message}`);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
