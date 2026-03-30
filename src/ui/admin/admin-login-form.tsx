"use client";

import type { FormEvent } from "react";
import { useState } from "react";

import { Card } from "@/src/ui/shared/card";
import { Field } from "@/src/ui/shared/field";
import { StatusBanner } from "@/src/ui/shared/status-banner";

type Banner =
  | { tone: "success" | "warning" | "danger"; title: string; description: string }
  | null;

type LoginFieldErrors = Partial<{
  email: string;
  password: string;
}>;

type ResetFieldErrors = Partial<{
  email: string;
}>;

type ResetApiError = {
  error?: string;
  message?: string;
  code?: string;
  details?: {
    fieldErrors?: Partial<Record<"email", string[]>>;
    formErrors?: string[];
  };
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getFirstError(errors?: string[]) {
  return errors?.[0];
}

function validateLoginForm(nextEmail: string, nextPassword: string) {
  const normalizedEmail = nextEmail.trim().toLowerCase();
  const normalizedPassword = nextPassword.trim();

  const errors: LoginFieldErrors = {};

  if (!normalizedEmail) {
    errors.email = "Completá tu email.";
  } else if (!emailPattern.test(normalizedEmail)) {
    errors.email = "Ingresá un email válido.";
  }

  if (!normalizedPassword) {
    errors.password = "Completá tu contraseña.";
  }

  return errors;
}

function validateResetEmail(nextEmail: string) {
  const normalizedEmail = nextEmail.trim();

  if (!normalizedEmail) {
    return { email: "Completá tu email." } satisfies ResetFieldErrors;
  }

  if (!emailPattern.test(normalizedEmail)) {
    return { email: "Ingresá un email válido." } satisfies ResetFieldErrors;
  }

  return {};
}

export function AdminLoginForm({ defaultEmail }: { defaultEmail: string }) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  const [loginFieldErrors, setLoginFieldErrors] = useState<LoginFieldErrors>({});
  const [showResetForm, setShowResetForm] = useState(false);
  const [resetEmail, setResetEmail] = useState(defaultEmail);
  const [requestingReset, setRequestingReset] = useState(false);
  const [resetBanner, setResetBanner] = useState<Banner>(null);
  const [resetFieldErrors, setResetFieldErrors] = useState<ResetFieldErrors>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateLoginForm(email, password);
    setLoginFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setBanner({
        tone: "warning",
        title: "Revisá el login",
        description: nextErrors.email ?? nextErrors.password ?? "Completá los datos para iniciar sesión.",
      });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const payload = (await response.json()) as {
        error?: string;
        message?: string;
        code?: string;
        details?: {
          fieldErrors?: Partial<Record<"email" | "password", string[]>>;
          formErrors?: string[];
        };
      };

      if (!response.ok) {
        const validationEmailError = getFirstError(payload.details?.fieldErrors?.email);
        const validationPasswordError = getFirstError(payload.details?.fieldErrors?.password);
        const validationFormError = getFirstError(payload.details?.formErrors);

        if (validationEmailError || validationPasswordError) {
          setLoginFieldErrors({
            email: validationEmailError,
            password: validationPasswordError,
          });
        }

        throw new Error(
          validationEmailError ??
            validationPasswordError ??
            validationFormError ??
            payload.message ??
            payload.error ??
            "No se pudo iniciar sesión.",
        );
      }

      setLoginFieldErrors({});
      setBanner({
        tone: "success",
        title: "Sesión iniciada",
        description: "Entrando al panel admin...",
      });
      window.location.assign("/admin");
    } catch (error) {
        setBanner({
          tone: "danger",
          title: "No se pudo iniciar sesión",
          description: error instanceof Error ? error.message : "Revisá tus credenciales.",
        });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateResetEmail(resetEmail);
    setResetFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setResetBanner({
        tone: "warning",
        title: "Revisá el email",
        description: nextErrors.email ?? "Ingresá un email válido para continuar.",
      });
      return;
    }

    setRequestingReset(true);

    try {
      const response = await fetch("/api/admin/password-reset/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: resetEmail }),
      });
      const payload = (await response.json()) as ResetApiError;

      if (!response.ok) {
        const validationEmailError = getFirstError(payload.details?.fieldErrors?.email);

        if (validationEmailError) {
          setResetFieldErrors({ email: validationEmailError });
        }

        setResetBanner({
          tone: "warning",
          title: "Revisá el email",
          description:
            validationEmailError ??
            payload.error ??
            payload.message ??
            "Ingresá un email válido para continuar.",
        });
        return;
      }

      setResetBanner({
        tone: "success",
        title: "Revisá tu email",
        description:
          payload.message ??
          "Si el email existe, te enviamos instrucciones para cambiar tu contraseña.",
      });
    } catch {
      setResetBanner({
        tone: "danger",
        title: "No pudimos iniciar el cambio de contraseña",
        description: "Probá de nuevo en unos minutos.",
      });
    } finally {
      setRequestingReset(false);
    }
  }

  return (
    <div className="auth-shell">
      <Card className="auth-card">
        <div className="stack">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                {showResetForm ? "Recuperación de acceso (Admin)" : "Admin login"}
              </p>
              <h2>
                {showResetForm ? "Restablecer contraseña" : "Entrá al panel de turnos"}
              </h2>
            </div>
          </div>

          {showResetForm ? (
            <div className="stack auth-reset-panel">
              {resetBanner ? (
                <StatusBanner
                  tone={resetBanner.tone}
                  title={resetBanner.title}
                  description={resetBanner.description}
                />
              ) : null}

              <form className="stack" onSubmit={handlePasswordReset}>
                <Field
                  label="Email"
                  hint="Si el email existe, te vamos a mandar un enlace para cambiar la contraseña."
                  required
                  error={resetFieldErrors.email}
                >
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(event) => {
                      setResetEmail(event.target.value);
                      setResetFieldErrors((current) => ({ ...current, email: undefined }));
                    }}
                    autoComplete="email"
                  />
                </Field>
                <button className="button" type="submit" disabled={requestingReset}>
                  {requestingReset ? "Enviando..." : "Enviar enlace de cambio"}
                </button>
              </form>

              <button
                className="auth-reset-link"
                type="button"
                onClick={() => {
                  setShowResetForm(false);
                  setResetBanner(null);
                }}
              >
                Volver al login
              </button>
            </div>
          ) : (
            <>
              {banner ? (
                <StatusBanner
                  tone={banner.tone}
                  title={banner.title}
                  description={banner.description}
                />
              ) : null}

              <form className="stack" onSubmit={handleSubmit}>
                <Field label="Email (admin)" error={loginFieldErrors.email}>
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setLoginFieldErrors((current) => ({ ...current, email: undefined }));
                    }}
                    autoComplete="email"
                    aria-invalid={Boolean(loginFieldErrors.email)}
                  />
                </Field>
                <Field label="Contraseña" error={loginFieldErrors.password}>
                  <div className="password-field">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setLoginFieldErrors((current) => ({ ...current, password: undefined }));
                      }}
                      autoComplete="current-password"
                      aria-invalid={Boolean(loginFieldErrors.password)}
                    />
                    <button
                      className="password-field__toggle"
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-pressed={showPassword}
                      aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                      title={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                    >
                      {showPassword ? (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 3l18 18" />
                          <path d="M10.58 10.58A2 2 0 0 0 13.41 13.41" />
                          <path d="M6.47 6.45C4.06 8.08 2.36 10.4 1.5 12c1.87 3.43 5.68 7 10.5 7 1.76 0 3.42-.38 4.91-1.06" />
                          <path d="M9.88 4.24A11.1 11.1 0 0 1 12 4c4.82 0 8.63 3.57 10.5 8-1.04 1.92-2.46 3.7-4.19 5.02" />
                        </svg>
                      ) : (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </Field>
                <label className="login-check">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                  />
                  <span>Mantener sesión iniciada</span>
                </label>
                <button className="button" type="submit" disabled={submitting}>
                  {submitting ? "Ingresando..." : "Iniciar sesión"}
                </button>
              </form>

              <button
                className="auth-reset-link"
                type="button"
                onClick={() => {
                  setShowResetForm(true);
                  setBanner(null);
                }}
                aria-expanded={showResetForm}
              >
                Olvidé mi contraseña
              </button>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
