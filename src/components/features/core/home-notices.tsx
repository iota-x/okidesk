"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/app/toast";

/** ?welcome=1 -> one welcome toast, then the param is removed from the URL. */
export function HomeNotices({ welcome, guest }: { welcome: boolean; guest: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (!welcome || done.current) return;
    done.current = true;
    toast({ kind: "success", text: "Welcome to Okidesk" });
    router.replace(guest ? "/home?guest=1" : "/home");
  }, [welcome, guest, toast, router]);
  return null;
}
