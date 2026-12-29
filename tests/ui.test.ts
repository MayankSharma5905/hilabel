import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/lib/languages";
import { UI, errorKey, errorText } from "@/lib/ui";

const SCRIPT: Record<string, RegExp> = { "en-IN": /[a-z]/i, "hi-IN": /\p{Script=Devanagari}/u, "mr-IN": /\p{Script=Devanagari}/u, "bn-IN": /\p{Script=Bengali}/u, "gu-IN": /\p{Script=Gujarati}/u, "kn-IN": /\p{Script=Kannada}/u, "ml-IN": /\p{Script=Malayalam}/u, "od-IN": /\p{Script=Oriya}/u, "pa-IN": /\p{Script=Gurmukhi}/u, "ta-IN": /\p{Script=Tamil}/u, "te-IN": /\p{Script=Telugu}/u };
/** Names and marks that are the same in every language. */
const plain = (text: string) => text.replace(/\{n\}|\[unclear\]|Sarvam( AI)?|https/g, "");

describe.each(LANGUAGE_CODES)("labels in %s", (code) => {
  const ui = UI[code];
  it("are all in the right script", () => {
    for (const [key, text] of Object.entries(ui)) {
      expect(text, key).toMatch(SCRIPT[code]);
      for (const other of LANGUAGE_CODES.filter((c) => SCRIPT[c].source !== SCRIPT[code].source)) expect(plain(text), key).not.toMatch(SCRIPT[other]);
    }
  });
  it("keep their marks and name buttons as they are shown", () => {
    expect(ui.emergency.split("{n}")).toHaveLength(2);
    expect(ui.gaps).toContain("[unclear]");
    expect(ui.sameTable).toContain(ui.scanNow);
    expect(ui.eTap).toContain(ui.listen);
    expect(ui.notice2).toContain("Sarvam AI");
  });
});

describe("error messages", () => {
  const files = ["lib", "components", "app/api/chat", "app/api/scan", "app/api/structure", "app/api/transcribe", "app/api/speak"].flatMap((d) => readdirSync(d).filter((f) => /\.tsx?$/.test(f) && f !== "ui.ts").map((f) => `${d}/${f}`));
  const sources = files.map((f) => readFileSync(f, "utf8"));
  const direct = sources.flatMap((s) => [...s.matchAll(/(?:Error\((?:\d+, )?|on(?:Error|Fail)\(|data\?\.error \?\? )"([A-Z][^"]*)"/g)].map((m) => m[1]));
  // The camera picks one of two messages.
  const picked = [...readFileSync("components/CameraScan.tsx", "utf8").matchAll(/^ +[?:] "([A-Z][^"]*)"/gm)].map((m) => m[1]);
  const messages = [...direct, ...picked];
  it("are all found and translated", () => {
    expect(messages.length).toBeGreaterThan(25);
    expect(picked).toHaveLength(2);
    expect(messages.filter((m) => !errorKey(m))).toEqual([]);
  });
  it("never show English in another language", () => {
    expect(errorText("Something new went wrong", "hi-IN")).toBe(UI["hi-IN"].eFailed);
    expect(errorText("The answer was cut off. Please try again.", "ta-IN")).toBe(UI["ta-IN"].eAnswer);
    expect(errorText("Any text.", "en-IN")).toBe("Any text.");
  });
});
