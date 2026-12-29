"use client";
import { useRef } from "react";
import type { LanguageCode } from "@/lib/languages";
import { readOnlyNote, reasonText } from "@/lib/reasons";
import { UI } from "@/lib/ui";
import { verdictTitle, type Level, type Verdict } from "@/lib/verdict";
import { LabelTable } from "./LabelTable";

/** A sign as well as a colour, for people who cannot tell red from green. */
const SIGN: Record<Level, string> = { red: "✕", orange: "!", green: "✓", grey: "?", waiting: "…" };

/** The result as one slim bar, in the style of the message bar. A tap opens every reason and everything read from the packet. */
export function VerdictCard({ verdict, language, text }: { verdict: Verdict; language: LanguageCode; text: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const { level, healthKnown, reasons } = verdict;
  const title = verdictTitle(level, language);
  const notes = [
    ...(!healthKnown && level !== "waiting" ? [verdictTitle("waiting", language)] : []),
    ...(level === "green" ? [readOnlyNote(language)] : []),
  ];
  // What the user must not miss is never cut off or left for the details.
  const serious = reasons.filter((r) => r.kind === "has" || r.kind === "may").map((r) => reasonText(r, language));
  const brief = serious.length ? serious : [...notes.slice(0, 1), ...reasons.map((r) => reasonText(r, language))];
  return (
    <section className={`verdict ${level}`} aria-live="polite">
      <button type="button" className="result" title={UI[language].details} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <span className="sign" aria-hidden="true">{SIGN[level]}</span>
        <span className="brief" lang={language}>
          <strong>{title}</strong>
          {brief.length > 0 && <span className={serious.length ? undefined : "short"}>{brief.join(serious.length ? " " : " · ")}</span>}
        </span>
        <span className="hidden" lang={language}>{UI[language].details}</span>
      </button>
      <dialog ref={dialog} className="sheet" aria-labelledby="result-title" onClick={(e) => { if (e.target === e.currentTarget) close(); /* the dark area outside */ }}>
        <div className="sheet-body">
          <div className="sheet-head">
            <h2 id="result-title" lang={language}>{title}</h2>
            <button type="button" className="info" aria-label={UI[language].close} title={UI[language].close} onClick={close}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="say" lang={language}>
            {reasons.length > 0 && <ul>{reasons.map((r, i) => <li key={i}>{reasonText(r, language)}</li>)}</ul>}
            {notes.map((n) => <p key={n}>{n}</p>)}
          </div>
          <h3 lang={language}>{UI[language].packet}</h3>
          <LabelTable text={text} />
        </div>
      </dialog>
    </section>
  );
}
