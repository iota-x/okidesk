import { MessageSquareOff } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="rounded-[22px] border-[1.25px] border-line bg-surface p-6">
      <EmptyState icon={MessageSquareOff} title="This chat does not exist" body="It may have been cleared from AI settings. Start a new chat to ask something." action={<ButtonLink href="/ai" variant="primary">New chat</ButtonLink>} />
    </div>
  );
}
