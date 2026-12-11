"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { loadSampleTerm } from "@/app/(app)/home/actions";
import { useRun } from "./use-run";

export function SampleTermButton() {
  const router = useRouter();
  const toast = useToast();
  const { run, pending, error } = useRun();
  return (
    <>
      <Button
        variant="secondary"
        loading={pending}
        onClick={() =>
          run(loadSampleTerm, () => {
            toast({ kind: "success", text: "Sample term loaded. It is made-up data you can delete any time." });
            router.refresh();
          })
        }
      >
        Load a sample term
      </Button>
      {error ? (
        <p role="alert" className="w-full text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}
    </>
  );
}
