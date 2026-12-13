"use client";
import type { TryItSpec } from "@/lib/tryit/schema";
import { TryPick } from "./TryPick";
import { TrySql } from "./TrySql";
import { TryText } from "./TryText";

/** One optional exercise box. Nothing it does is saved, sent or scored. */
export function TryIt({ spec }: { spec: TryItSpec }) {
  switch (spec.kind) {
    case "pick":
      return <TryPick spec={spec} />;
    case "sql":
      return <TrySql spec={spec} />;
    default:
      return <TryText spec={spec} />;
  }
}
