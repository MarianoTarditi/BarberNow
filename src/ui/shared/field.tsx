import type { PropsWithChildren } from "react";

type FieldProps = PropsWithChildren<{
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
}>;

export function Field({ label, hint, error, required, children }: FieldProps) {
  return (
    <label className="field">
      <span>
        {label}
        {required ? (
          <span aria-hidden="true" className="field__required">
            {" "}
            *
          </span>
        ) : null}
      </span>
      {children}
      {hint ? <small className="field__hint">{hint}</small> : null}
      {error ? <small className="field__error">{error}</small> : null}
    </label>
  );
}
