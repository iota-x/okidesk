"use client";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";

const Ctx = createContext(true);

/** Whether the student keeps chat history (AI settings). Provided by the /ai layout. */
export function SaveHistoryProvider({ value, children }: { value: boolean; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useSaveHistory = () => useContext(Ctx);

export function UnsavedNote() {
  return (
    <p className="px-1 text-[12px] leading-[16px] text-muted">
      This chat won&apos;t be saved. <Link href="/ai/settings" className="font-bold text-ink underline">Change in AI settings</Link>
    </p>
  );
}
