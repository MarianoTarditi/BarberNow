import type { PropsWithChildren } from "react";

type FieldProps = PropsWithChildren<{
  label: string;
  hint?: string;
}>;

export function Field({ label, hint, children }: FieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}
