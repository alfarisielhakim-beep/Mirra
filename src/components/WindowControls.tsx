import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

export function useMaximized() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const win = getCurrentWindow();
    const sync = () => win.isMaximized().then((m) => setMaximized(!!m)).catch(() => {});
    sync();
    const listening = win.onResized(sync);
    return () => {
      listening.then((unlisten) => unlisten());
    };
  }, []);

  return maximized;
}

// The native resize corners are 4px squares, entirely outside an 18px rounded corner.
const CORNERS = [
  ["NorthWest", "top-0 left-0 cursor-nwse-resize"],
  ["NorthEast", "top-0 right-0 cursor-nesw-resize"],
  ["SouthWest", "bottom-0 left-0 cursor-nesw-resize"],
  ["SouthEast", "bottom-0 right-0 cursor-nwse-resize"],
] as const;

export function ResizeCorners() {
  return CORNERS.map(([direction, position]) => (
    <div
      key={direction}
      aria-hidden="true"
      data-corner={direction}
      className={`fixed z-[70] w-3 h-3 ${position}`}
      onPointerDown={(e) => {
        if (e.button === 0) void getCurrentWindow().startResizeDragging(direction);
      }}
    />
  ));
}

const BUTTON =
  "w-10 h-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 focus-visible:-outline-offset-2";

function Glyph({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className="w-4 h-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function WindowControls({ maximized }: { maximized: boolean }) {
  const label = maximized ? "Restore" : "Maximize";
  return (
    // Above the About overlay: window chrome stays usable while a dialog is open.
    <div className="window-tab absolute top-0 right-0 z-[60] h-8 flex rounded-bl-xl">
      <button
        type="button"
        aria-label="Minimize"
        title="Minimize"
        onClick={() => void getCurrentWindow().minimize()}
        className={`${BUTTON} rounded-bl-xl hover:bg-zinc-400/25 hover:text-zinc-900 dark:hover:text-zinc-100`}
      >
        <Glyph>
          <path d="M3.5 8h9" />
        </Glyph>
      </button>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => void getCurrentWindow().toggleMaximize()}
        className={`${BUTTON} hover:bg-zinc-400/25 hover:text-zinc-900 dark:hover:text-zinc-100`}
      >
        <span className="maximize-glyph" data-maximized={maximized || undefined}>
          <Glyph>
            <rect className="front" x="3" y="3" width="10" height="10" rx="2.5" />
            <path className="back" d="M6 3.2h4.8a2 2 0 0 1 2 2V10" />
          </Glyph>
        </span>
      </button>
      <button
        type="button"
        aria-label="Close"
        title="Close"
        // close() raises CloseRequested, so minimize-to-tray still decides what happens.
        onClick={() => void getCurrentWindow().close()}
        className={`${BUTTON} hover:bg-rose-600 hover:text-white dark:hover:text-white`}
      >
        <Glyph>
          <path d="m4 4 8 8M12 4l-8 8" />
        </Glyph>
      </button>
    </div>
  );
}
