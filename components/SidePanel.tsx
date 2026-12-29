"use client";
import { useRef, useState, type ReactNode } from "react";
import { useUi } from "@/lib/useUi";

interface Props {
  /** How many issues and foods are saved, shown on the button. */
  count: number;
  /** Rendered only while open. */
  children: ReactNode;
  onOpen: () => void;
  onClosed: () => void;
  onClear: () => void;
}

/** The list button and the side panel it opens. A native dialog handles focus, Escape and the phone's back button. */
export function SidePanel({ count, children, onOpen, onClosed, onClear }: Props) {
  const ui = useUi();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className="info health" aria-label={count ? `${ui.settings}, ${ui.health}: ${count}` : ui.settings} title={ui.settings} aria-haspopup="dialog" onClick={() => { onOpen(); setOpen(true); dialog.current?.showModal(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6v.01M4.5 12v.01M4.5 18v.01" /></svg>
        {count > 0 && <b aria-hidden="true">{count}</b>}
      </button>
      <dialog
        ref={dialog} className="side" aria-labelledby="side-title"
        onClose={() => { setOpen(false); onClosed(); }}
        onClick={(e) => { if (e.target === e.currentTarget) close(); /* the dark area outside */ }}
      >
        <div className="sheet-body side-body">
          <div className="sheet-head">
            <h2 id="side-title">{ui.settings}</h2>
            <button type="button" className="info" aria-label={ui.close} title={ui.close} onClick={close}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          {open && children}
          <button type="button" className="link clear" onClick={() => { close(); onClear(); }}>{ui.clear}</button>
        </div>
      </dialog>
    </>
  );
}
