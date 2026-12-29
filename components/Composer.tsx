"use client";
import { useState } from "react";
import { readPhotos, stopSpeaking, unlockAudio } from "@/lib/browser";
import type { LanguageCode } from "@/lib/languages";
import { UI } from "@/lib/ui";
import type { ScanResponse } from "@/lib/schemas";
import { MicButton, type MicState } from "./MicButton";

interface Props {
  language: LanguageCode;
  typed: string;
  busy: boolean;
  onTyped: (text: string) => void;
  onSend: (text: string) => void;
  onPhotos: (result: ScanResponse) => void;
  onError: (message: string) => void;
}

/** One bar for everything the user can send: a photo, typed text or speech. The mic becomes "send" once there is text. */
export function Composer({ language, typed, busy, onTyped, onSend, onPhotos, onError }: Props) {
  const [mic, setMic] = useState<MicState>("idle");
  const [reading, setReading] = useState(false);
  const ui = UI[language];
  const text = typed.trim();
  const status = reading ? ui.reading : mic === "idle" ? "" : ui[mic];
  const locked = busy || reading;

  async function addPhotos(files: File[]) {
    if (!files.length) return;
    stopSpeaking();
    setReading(true);
    onError("");
    try {
      onPhotos(await readPhotos(files));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setReading(false);
    }
  }

  return (
    <form className="composer" lang={language} onSubmit={(e) => { e.preventDefault(); if (text && !locked) { unlockAudio(); onSend(text); } }}>
      <label className={locked || mic !== "idle" ? "round plain off" : "round plain"} title={ui.addPicture}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <input
          type="file" accept="image/*" multiple aria-label={ui.addPicture} disabled={locked || mic !== "idle"}
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void addPhotos(files); }}
        />
      </label>
      {status
        ? <p className="status" role="status">{status}</p>
        : <input className="line" value={typed} maxLength={1000} placeholder={ui.type} aria-label={ui.typeMessage} enterKeyHint="send" onChange={(e) => onTyped(e.target.value)} />}
      {text && mic === "idle" ? (
        <button className="round" aria-label={ui.send} title={ui.send} disabled={locked}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
        </button>
      ) : <MicButton language={language} disabled={locked} state={mic} onState={setMic} onText={onSend} onError={onError} />}
    </form>
  );
}
