"use client";
import { useEffect } from "react";
import { ErrorState } from "@/components/states/ErrorState";
import "./globals.css";

/** Last resort, when the root layout itself fails: it replaces the whole document, so it brings its own <html>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en" data-theme="system">
      <body>
        <main className="px-4 sm:px-5">
          <ErrorState onRetry={reset} digest={error.digest} />
        </main>
      </body>
    </html>
  );
}
