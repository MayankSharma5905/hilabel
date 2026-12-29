"use client";
import { Fragment, useState } from "react";
import { addIngredient, editCell, toTable, type Cell } from "@/lib/labelTable";
import { useUi } from "@/lib/useUi";

interface Props {
  text: string;
  doubts?: string[];
  /** Leave out to show the tables without editing. */
  onChange?: (text: string) => void;
}

export function LabelTable({ text, doubts = [], onChange }: Props) {
  const ui = useUi();
  const [added, setAdded] = useState("");
  /** Null until the user opens or closes it. */
  const [nutritionOpen, setNutritionOpen] = useState<boolean | null>(null);
  const { ingredients, allergens, nutrition, hasList } = toTable(text);
  const unsure = (value: string) => {
    const words: string[] = value.toLowerCase().match(/\d+(?:\.\d+)?|[\p{L}\p{M}]{3,}/gu) ?? [];
    return /\[unclear\]/i.test(value) || doubts.some((d) => words.includes(d));
  };
  // Saved when leaving the cell: a comma typed half way would otherwise split the row.
  const field = (c: Cell, label: string) => onChange
    ? <textarea key={`${c.from}:${c.value}`} className="cell" rows={Math.max(1, Math.ceil(c.value.length / 26))} aria-label={label} defaultValue={c.value}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
        onBlur={(e) => { if (e.target.value.trim() !== c.value) onChange(editCell(text, c, e.target.value)); }} />
    : c.value;
  const showPercent = ingredients.some((i) => i.percent);
  const columns = Math.max(nutrition.head.length, ...nutrition.rows.map((r) => r.length));

  const add = onChange && (
    <form className="pill" onSubmit={(e) => { e.preventDefault(); if (!added.trim()) return; onChange(addIngredient(text, added)); setAdded(""); }}>
      <input value={added} maxLength={200} placeholder={ui.addMissing} aria-label={ui.addMissing} onChange={(e) => setAdded(e.target.value)} />
      <button className="round" aria-label={ui.add} title={ui.add} disabled={!added.trim()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
    </form>
  );
  // Folded while checking a full label, because it doubled the length of the page. Open when something in it needs a look.
  const showNutrition = nutritionOpen ?? (!onChange || !hasList || nutrition.rows.some((row) => row.some((c) => unsure(c.value))));

  return (
    <div className="stack">
      {ingredients.length > 0 ? (
        <div className="card">
          <table className="items">
            <caption>{ui.ingredients} ({ingredients.length})</caption>
            <thead className="hidden"><tr><th scope="col">{ui.number}</th><th scope="col">{ui.ingredient}</th>{showPercent && <th scope="col">{ui.amount}</th>}{onChange && <th>{ui.remove}</th>}</tr></thead>
            <tbody>
              {ingredients.map((c, i) => (
                <Fragment key={`${i}:${c.from}`}>
                {c.group && c.group !== ingredients[i - 1]?.group && <tr className="group"><th colSpan={2 + Number(showPercent) + Number(!!onChange)} scope="colgroup">{c.group}</th></tr>}
                <tr className={unsure(c.value) ? "unsure" : undefined}>
                  <td>{i + 1}</td><td className="wide">{field(c, `${ui.ingredient} ${i + 1}`)}</td>
                  {showPercent && <td className="percent">{c.percent && <span className="share">{c.percent}</span>}</td>}
                  {onChange && <td><button className="remove" aria-label={`${ui.remove}: ${c.value}`} onClick={() => onChange(editCell(text, c, ""))}>✕</button></td>}
                </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
          {add}
        </div>
      ) : (
        <>
          {!hasList && nutrition.rows.length > 0 ? (
            <p className="notice info-note" role="status"><strong>{ui.tableRead}</strong><span>{onChange ? ui.nextList : ui.listNotAdded}</span></p>
          ) : (
            <p className="notice warn" role="alert">{hasList ? ui.listEmpty : ui.listMissing} {onChange ? ui.addPhotoOrType : ui.addPhoto}</p>
          )}
          {add}
        </>
      )}
      {allergens.length > 0 && (
        <div className="card">
          <table>
            <caption>{ui.allergy}</caption>
            <tbody>{allergens.map((c, i) => <tr key={`${i}:${c.from}`} className={unsure(c.value) ? "unsure" : undefined}><td className="wide">{field(c, `${ui.allergy} ${i + 1}`)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {nutrition.rows.length > 0 && (
        <details className="card" open={showNutrition}>
          <summary onClick={(e) => { e.preventDefault(); setNutritionOpen(!showNutrition); }}><span>{ui.nutrition}</span> ({nutrition.rows.length})</summary>
          <div className="scroll" tabIndex={0} role="region" aria-label={ui.nutrition} onFocus={() => setNutritionOpen(true) /* must not fold up once a yellow cell is corrected */}>
            <table>
              <thead><tr>{Array.from({ length: columns }, (_, i) => <th key={i} scope="col">{(i === 0 ? ui.nutrient : nutrition.head[i]) || (i === 1 ? ui.amount : "")}</th>)}</tr></thead>
              <tbody>
                {nutrition.rows.map((row, r) => (
                  <tr key={`${r}:${row[0].from}`} className={row.some((c) => unsure(c.value)) ? "unsure" : undefined}>
                    {Array.from({ length: columns }, (_, i) => <td key={i} className={i ? undefined : "wide"}>{row[i] && field(row[i], i ? `${row[0].value}, ${nutrition.head[i] || i}` : `${ui.nutrient} ${r + 1}`)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
