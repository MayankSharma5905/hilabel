"use client";
import { useState } from "react";
import { readPhotos } from "@/lib/browser";
import type { ScanResponse } from "@/lib/schemas";
import { useUi } from "@/lib/useUi";
import { CameraScan } from "./CameraScan";

interface Props {
  hasText: boolean;
  hasNutrition: boolean;
  onText: (result: ScanResponse) => void;
  onError: (message: string) => void;
}

export function LabelCapture({ hasText, hasNutrition, onText, onError }: Props) {
  const ui = useUi();
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const [noCamera, setNoCamera] = useState(false);

  async function handle(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    onError("");
    try {
      onText(await readPhotos([...files]));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (busy) return <p className="status loading" role="status">{ui.readingLabel}</p>;
  if (camera) {
    return (
      <CameraScan
        hasNutrition={hasNutrition}
        onText={onText} onClose={() => setCamera(false)}
        onFail={(message) => { setCamera(false); setNoCamera(true); onError(message); }}
      />
    );
  }
  const input = (camera: boolean) => (
    <input
      type="file" accept="image/*" multiple={!camera} {...(camera ? { capture: "environment" as const } : {})}
      onChange={(e) => { void handle(e.target.files); e.target.value = ""; }}
    />
  );
  // Once a label is read these are side matters, so they become two quiet buttons in one row.
  const second = hasText ? "button soft" : "button secondary";
  return (
    <div className={hasText ? "pair" : "stack"}>
      <button className={hasText ? "button soft" : "button"} onClick={() => { onError(""); setCamera(true); }}>{hasText ? ui.more : ui.camera}</button>
      {noCamera && <label className={second}>{ui.takePhoto}{input(true)}</label>}
      <label className={second}>{ui.gallery}{input(false)}</label>
    </div>
  );
}
