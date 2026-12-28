import { AppWindow, MonitorSmartphone, Square, XCircle } from "lucide-react";
import type { AppSession } from "../types/mirra";

interface ActiveSessionsBarProps {
  sessions: AppSession[];
  onStopSession: (id: string) => void;
  onStopAll: () => void;
}

export function ActiveSessionsBar({
  sessions,
  onStopSession,
  onStopAll,
}: ActiveSessionsBarProps) {
  if (sessions.length === 0) {
    return null;
  }

  return (
    <div className="h-12 shrink-0 border-t border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/90 dark:bg-[#171d26] px-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 overflow-x-auto py-1">
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0 mr-1">
          Active ({sessions.length})
        </span>
        {sessions.map((session) => (
          <div
            key={session.id}
            className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-lg bg-white dark:bg-zinc-800/60 border border-zinc-200 dark:border-transparent text-xs shrink-0"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {session.sessionType === "app" ? (
              <AppWindow className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
            ) : (
              <MonitorSmartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-500" aria-hidden="true" />
            )}
            <span className="font-medium">{session.label}</span>
            <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
              {session.deviceName}
            </span>
            <button
              type="button"
              onClick={() => onStopSession(session.id)}
              aria-label={`Stop ${session.label}`}
              title="Stop session"
              className="p-0.5 rounded hover:bg-rose-500/15 text-zinc-500 dark:text-zinc-400 hover:text-rose-500 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      {sessions.length > 1 && (
        <button
          type="button"
          onClick={onStopAll}
          className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
        >
          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
          Stop all
        </button>
      )}
    </div>
  );
}
