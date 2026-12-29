"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { useUi } from "@/lib/useUi";

/** Opens by itself over the first screen. Only its button removes it, so nothing is scanned or typed before that. */
export function Notice({ children, onAccept }: { /** The language button: the one in the header cannot be reached yet. */ children: ReactNode; onAccept: () => void }) {
  const ui = useUi();
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    dialog.current.focus(); // Start at the text. The browser would pick the button and draw a ring around it.
  };
  useEffect(open, []);
  return (
    // Browsers can still close it, for example with a second press of the back button. Then it opens again.
    <dialog ref={dialog} tabIndex={-1} className="sheet" aria-labelledby="notice-title" aria-describedby="notice-text" onCancel={(e) => e.preventDefault()} onClose={open}>
      <div className="sheet-body stack">
        <div className="notice-head">
          <h2 id="notice-title">{ui.before}</h2>
          {children}
        </div>
        <div id="notice-text" className="stack">
          <p>{ui.notice1}</p>
          <p>{ui.notice2}</p>
        </div>
        <button className="button" onClick={onAccept}>{ui.understand}</button>
      </div>
    </dialog>
  );
}
