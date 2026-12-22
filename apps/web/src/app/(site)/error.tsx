"use client";
import { useEffect } from "react";
import { ErrorState } from "@/components/states/ErrorState";

/** Shown when rendering a page fails. `reset` renders the page again. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return <ErrorState onRetry={reset} digest={error.digest} />;
}
