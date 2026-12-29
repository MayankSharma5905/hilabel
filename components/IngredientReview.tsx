"use client";
import { LabelTable } from "./LabelTable";
import { toTable } from "@/lib/labelTable";
import { hasUnreadIngredients } from "@/lib/sections";
import { useUi } from "@/lib/useUi";

interface Props {
  text: string;
  product: string;
  unclear: boolean;
  doubts: string[];
  busy: boolean;
  onChange: (text: string) => void;
  onProduct: (name: string) => void;
  onConfirm: () => void;
  onRetake: () => void;
}

export function IngredientReview({ text, product, unclear, doubts, busy, onChange, onProduct, onConfirm, onRetake }: Props) {
  const ui = useUi();
  const gaps = hasUnreadIngredients(text);
  const { hasList } = toTable(text);
  return (
    <div className="stack review">
      {(unclear || gaps || doubts.length > 0) && (
        <div className="notice warn" role="alert">
          {(unclear || gaps) && <p>{ui.gaps}</p>}
          {doubts.length > 0 && <p>{ui.doubts} <b>{doubts.join(", ")}</b></p>}
        </div>
      )}
      <p className="quiet">{ui.check}</p>
      <LabelTable text={text} doubts={doubts} onChange={(t) => onChange(t.slice(0, 12000))} />
      {hasList && (
        <label className="card field">
          <span className="quiet">{ui.product}</span>
          <input value={product} maxLength={80} placeholder={ui.productExample} onChange={(e) => onProduct(e.target.value)} />
        </label>
      )}
      <button className="link again" disabled={busy} onClick={onRetake}>{ui.startAgain}</button>
      {/* Stays at the bottom of the screen, however long the list is. */}
      <div className="confirm">
        <button className="button" disabled={busy || text.trim().length < 10} onClick={onConfirm}>
          {busy ? ui.understanding : !hasList ? ui.goNoList : gaps ? ui.goGaps : ui.matches}
        </button>
      </div>
    </div>
  );
}
