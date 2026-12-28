import { ChevronDown } from "lucide-react";

export function Advanced({ children }: { children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800">
      <summary className="flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-medium cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        Advanced
        <ChevronDown
          className="w-4 h-4 text-zinc-500 dark:text-zinc-400 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="px-4 pb-4 space-y-3">{children}</div>
    </details>
  );
}
