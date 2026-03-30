"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { Card } from "@/src/ui/shared/card";
import { Field } from "@/src/ui/shared/field";
import { StatusBanner } from "@/src/ui/shared/status-banner";

type Banner =
  | { tone: "success" | "warning" | "danger"; title: string; description: string }
  | null;

type ResetPasswordFieldErrors = Partial<{
  password: string;
  confirmPassword: string;
  token: string;
}>;

type ResetPasswordValidationDetails = {
  fieldErrors?: Partial<Record<"password" | "token", string[]>>;
  formErrors?: string[];
};

type ResetPasswordApiError = {
  error?: string;
  message?: string;
  code?: string;
  details?: ResetPasswordValidationDetails;
};

const MIN_PASSWORD_LENGTH = 8;

function getFirstError(errors?: string[]) {
  return errors?.[0];
}

function mapValidationDetails(details?: ResetPasswordValidationDetails): ResetPasswordFieldErrors {
  const nextErrors: ResetPasswordFieldErrors = {};

  if (!details?.fieldErrors) {
    return nextErrors;
  }

  const passwordError = getFirstError(details.fieldErrors.password);
  const tokenError = getFirstError(details.fieldErrors.token);

  if (passwordError) {
    nextErrors.password = passwordError;
  }

  if (tokenError) {
    nextErrors.token = tokenError;
  }

  return nextErrors;
}

function validatePassword(password: string, confirmPassword: string) {
  const nextErrors: ResetPasswordFieldErrors = {};

  if (!password.trim()) {
    nextErrors.password = "Completá la nueva contraseña.";
  } else if (password.trim().length < MIN_PASSWORD_LENGTH) {
    nextErrors.password = "La nueva contraseña debe tener al menos 8 caracteres.";
  }

  if (!confirmPassword.trim()) {
    nextErrors.confirmPassword = "Repetí la nueva contraseña.";
  } else if (password !== confirmPassword) {
    nextErrors.confirmPassword = "Las contraseñas no coinciden.";
  }

  return nextErrors;
}

export function AdminResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  const [fieldErrors, setFieldErrors] = useState<ResetPasswordFieldErrors>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validatePassword(password, confirmPassword);
    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setBanner({
        tone: "warning",
        title: "Revisá los datos",
        description: "Completá los campos y asegurate de respetar la longitud mínima.",
      });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const payload = (await response.json()) as ResetPasswordApiError;

      if (!response.ok) {
        const validationErrors = mapValidationDetails(payload.details);
        const formError = getFirstError(payload.details?.formErrors);
        const isValidationError =
          payload.code === "VALIDATION_ERROR" || payload.error === "Payload inválido.";

        if (Object.keys(validationErrors).length > 0) {
          setFieldErrors(validationErrors);
        }

        setBanner({
          tone: "warning",
          title: "Revisá los datos",
          description:
            validationErrors.password ??
            validationErrors.token ??
            formError ??
            (isValidationError
              ? "Completá los campos requeridos para cambiar la contraseña."
              : payload.error ?? "No pudimos cambiar la contraseña."),
        });
        return;
      }

      router.replace("/admin/login");
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pudimos cambiar la contraseña",
        description: error instanceof Error ? error.message : "Probá de nuevo en unos minutos.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <Card className="auth-card">
        <div className="stack">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Reset password</p>
              <h2>Definí una nueva contraseña</h2>
            </div>
          </div>

          {banner ? (
            <StatusBanner
              tone={banner.tone}
              title={banner.title}
              description={banner.description}
            />
          ) : null}

          <form className="stack" onSubmit={handleSubmit} noValidate>
            <Field
              label="Nueva contraseña"
              hint={`Usá al menos ${MIN_PASSWORD_LENGTH} caracteres.`}
              required
              error={fieldErrors.password}
            >
              <input
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFieldErrors((current) => ({ ...current, password: undefined }));
                }}
                minLength={MIN_PASSWORD_LENGTH}
                autoComplete="new-password"
                aria-invalid={Boolean(fieldErrors.password)}
              />
            </Field>
            <Field
              label="Repetir contraseña"
              required
              error={fieldErrors.confirmPassword}
            >
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setFieldErrors((current) => ({ ...current, confirmPassword: undefined }));
                }}
                autoComplete="new-password"
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
              />
            </Field>
            <button className="button" type="submit" disabled={submitting}>
              {submitting ? "Guardando..." : "Cambiar contraseña"}
            </button>
          </form>
        </div>
      </Card>
    </div>
  );
}
