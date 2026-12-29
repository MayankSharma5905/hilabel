import type { ReactNode } from "react";

interface Props<T extends string> {
  /** Read out by screen readers. Show a heading beside it as well. */
  label: string;
  /** Empty shows the placeholder. */
  value: T | "";
  placeholder?: string;
  options: { value: T; text: string }[];
  onChange: (value: T) => void;
  /** Makes it a small button that shows this instead of the full name of the choice. */
  button?: ReactNode;
}

/**
 * The one dropdown of the app. It is a real <select>, so keyboards and screen readers work as usual.
 * Browsers with `appearance: base-select` show our own list (see .dropdown in globals.css); others open their normal one.
 */
export function Dropdown<T extends string>({ label, value, placeholder, options, onChange, button }: Props<T>) {
  return (
    <div className={button ? "dropdown small" : "dropdown"}>
      {button && <span className="face" aria-hidden="true">{button}</span>}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {placeholder && <option value="" disabled hidden>{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
      </select>
      {!button && <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>}
    </div>
  );
}
