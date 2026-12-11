"use client";
// CONTRACT (owned by the AI agent): side panel for screen 23 "Journal chat".
// The journal editor renders <JournalChatPanel journalId=... onClose=... /> on the right (width 400).
export function JournalChatPanel({ journalId, onClose }: { journalId: string; onClose: () => void }) {
  void journalId;
  return (
    <aside className="w-[400px] shrink-0 border-l border-divider p-6">
      <button type="button" onClick={onClose}>Close</button>
    </aside>
  );
}
