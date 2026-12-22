import type { Metadata } from "next";
import { NotFoundState } from "@/components/states/NotFoundState";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** A lesson or challenge that doesn't exist (notFound()), shown inside the sidebar layout. */
export default function SiteNotFound() {
  return <NotFoundState />;
}
