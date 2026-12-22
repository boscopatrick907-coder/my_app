"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "./run-action";

/** Runs a server action, then calls `onDone` on success or keeps the error to show. */
export function useSubmit(onDone?: () => void) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const submit = (fn: () => Promise<ActionResult>) => {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) onDone?.();
      else setError(res.error);
    });
  };
  return { pending, error, submit, setError };
}
