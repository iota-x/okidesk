export default function Loading() {
  return (
    <div className="flex h-full flex-col gap-4 rounded-[22px] border-[1.25px] border-line bg-surface p-5" aria-busy="true" aria-label="Loading chat">
      <div className="skeleton h-10 w-48 rounded-full" />
      <div className="skeleton h-[52px] w-[60%] rounded-[22px]" />
      <div className="skeleton ml-auto h-11 w-[30%] rounded-[22px]" />
      <div className="skeleton h-[72px] w-[60%] rounded-[22px]" />
    </div>
  );
}
