"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import styles from "./auth.module.css";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const next = params.get("next");
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/today";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const name = String(f.get("name") ?? "").trim();
    setError(null);
    start(async () => {
      const res =
        mode === "sign-up"
          ? await authClient.signUp.email({ email, password, name })
          : await authClient.signIn.email({ email, password });
      if (res.error) {
        setError(
          res.error.status === 401 || res.error.code === "INVALID_EMAIL_OR_PASSWORD"
            ? "That email and password don't match. Check them and try again."
            : res.error.code === "USER_ALREADY_EXISTS" || res.error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
              ? "An account with this email already exists. Sign in instead."
              : res.error.code === "PASSWORD_TOO_SHORT"
                ? "Use at least 8 characters for your password."
                : (res.error.message ?? "Something went wrong. Try again."),
        );
        return;
      }
      router.replace(dest);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className={styles.form} noValidate={false}>
      {mode === "sign-up" && (
        <label className="field">
          Your name
          <input className="input" name="name" autoComplete="name" required maxLength={80} />
        </label>
      )}
      <label className="field">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="field">
        Password
        <input
          className="input"
          name="password"
          type="password"
          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
          minLength={8}
          required
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "One moment…" : mode === "sign-up" ? "Create my account" : "Sign in"}
      </button>
      <p className={styles.switch}>
        {mode === "sign-up" ? (
          <>
            Already have an account? <Link href={`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link>
          </>
        ) : (
          <>
            New here? <Link href={`/sign-up${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link>
          </>
        )}
      </p>
    </form>
  );
}
