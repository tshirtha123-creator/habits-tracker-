"use client";
import { useState } from "react";
import { Button } from "../ui/button";
export type FieldSpec = {
  key: string;
  label: string;
  type?:
    | "text"
    | "number"
    | "date"
    | "time"
    | "textarea"
    | "select"
    | "checkbox"
    | "color";
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
  min?: number;
  max?: number;
  disabled?: boolean;
};
export function Fields({
  fields,
  values,
}: {
  fields: FieldSpec[];
  values: Record<string, unknown>;
}) {
  return (
    <div className="growth-fields">
      {fields.map((f) => (
        <label key={f.key} className={f.type === "textarea" ? "wide" : ""}>
          {f.type === "checkbox" ? (
            <>
              <input
                name={f.key}
                type="checkbox"
                defaultChecked={Boolean(values[f.key])}
                disabled={f.disabled}
              />
              {f.label}
            </>
          ) : (
            <>
              {f.label}
              {f.type === "select" ? (
                <select
                  name={f.key}
                  defaultValue={String(values[f.key] ?? "")}
                  required={f.required}
                  disabled={f.disabled}
                >
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  name={f.key}
                  defaultValue={String(values[f.key] ?? "")}
                  maxLength={10000}
                />
              ) : (
                <input
                  name={f.key}
                  type={f.type ?? "text"}
                  defaultValue={String(values[f.key] ?? "")}
                  required={f.required}
                  min={f.min}
                  max={f.max}
                  step={f.type === "number" ? "any" : undefined}
                  disabled={f.disabled}
                  maxLength={f.type === "text" || !f.type ? 200 : undefined}
                />
              )}
            </>
          )}
          {f.hint && <small>{f.hint}</small>}
        </label>
      ))}
    </div>
  );
}
export function Editor({
  title,
  children,
  onSubmit,
  onClose,
  submit = "Save",
  onChange,
}: {
  title: string;
  children: React.ReactNode;
  onSubmit: (f: FormData) => Promise<boolean>;
  onClose: () => void;
  submit?: string;
  onChange?: (f: FormData) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <section className="panel growth-editor" aria-label={title}>
      <header className="panel-heading">
        <h2>{title}</h2>
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
      </header>
      <form
        onChange={(e) => onChange?.(new FormData(e.currentTarget))}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setBusy(true);
          setError("");
          try {
            if (await onSubmit(form)) onClose();
            else
              setError(
                "Could not save. Check the message above and try again.",
              );
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Please check the fields",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {children}
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : submit}
        </Button>
      </form>
    </section>
  );
}
export const str = (f: FormData, k: string) => String(f.get(k) ?? "");
export const num = (f: FormData, k: string) => Number(f.get(k) || 0);
export const nullable = (f: FormData, k: string) => str(f, k) || null;
export function readFields(f: FormData, fields: FieldSpec[]) {
  return Object.fromEntries(
    fields
      .filter((x) => !x.disabled)
      .map((x) => [
        x.key,
        x.type === "number"
          ? num(f, x.key)
          : x.type === "checkbox"
            ? f.has(x.key)
            : str(f, x.key),
      ]),
  );
}
