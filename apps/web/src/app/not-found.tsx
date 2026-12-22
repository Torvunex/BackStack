import Link from "next/link";
import type { Metadata } from "next";
import { Wordmark } from "@/components/landing/HomeNav";
import { NotFoundState } from "@/components/states/NotFoundState";

export const metadata: Metadata = { title: { absolute: "Page not found · BackStack" }, robots: { index: false } };

/** Any address that matches no page. Site pages that call notFound() use (site)/not-found.tsx, inside the sidebar layout. */
export default function NotFound() {
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-4 sm:px-5">
          <Link href="/" className="ring-focus rounded" aria-label="BackStack home">
            <Wordmark />
          </Link>
        </div>
      </header>
      <main className="px-4 sm:px-5">
        <NotFoundState />
      </main>
    </>
  );
}
