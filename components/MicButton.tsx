"use client";
import { useEffect, useRef } from "react";
import { post, stopSpeaking } from "@/lib/browser";
import { useUi } from "@/lib/useUi";

const MAX_MS = 25_000; // Sarvam accepts up to 30 seconds.
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export type MicState = "idle" | "starting" | "recording" | "sending";
interface Props {
  language: string;
  disabled: boolean;
  /** Kept by the parent, which shows it in words beside the button. */
  state: MicState;
  onState: (state: MicState) => void;
  onText: (text: string) => void;
  onError: (message: string) => void;
}

export function MicButton({ language, disabled, state, onState: setState, onText, onError }: Props) {
  const ui = useUi();
  const recorder = useRef<MediaRecorder | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  async function start() {
    onError("");
    stopSpeaking();
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") {
      return onError("The microphone needs a secure (https) page. You can type instead.");
    }
    setState("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setState("idle");
      return onError("The microphone is blocked. Allow it in your browser settings, or type instead.");
    }
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (!mounted.current) return release();
    const rec = new MediaRecorder(stream, { mimeType: TYPES.find((t) => MediaRecorder.isTypeSupported(t)) });
    const chunks: Blob[] = [];
    const began = Date.now();
    const timer = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_MS);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      clearTimeout(timer);
      release();
      if (!mounted.current) return;
      if (Date.now() - began < 500) {
        setState("idle");
        return onError("That was too short. Tap once, speak, then tap again.");
      }
      setState("sending");
      try {
        const form = new FormData();
        form.append("audio", new Blob(chunks, { type: rec.mimeType.split(";")[0] }), "speech");
        form.append("language", language);
        const { text } = await post<{ text: string }>("/api/transcribe", form);
        if (!mounted.current) return;
        if (text) onText(text);
        else onError("I could not hear any words. Please try again.");
      } catch (e) {
        if (mounted.current) onError((e as Error).message);
      } finally {
        if (mounted.current) setState("idle");
      }
    };
    recorder.current = rec;
    rec.start();
    setState("recording");
  }

  const recording = state === "recording";
  return (
    <button
      type="button"
      className={recording ? "round recording" : "round"}
      aria-label={recording ? ui.stopAndSend : ui.tapToSpeak}
      title={recording ? ui.stopAndSend : ui.tapToSpeak}
      disabled={disabled || state === "starting" || state === "sending"}
      onClick={() => (recording ? recorder.current?.stop() : void start())}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {recording ? <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" /> : <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />}
      </svg>
    </button>
  );
}
