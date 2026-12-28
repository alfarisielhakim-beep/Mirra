import { useEffect } from "react";
import { ExternalLink, X } from "lucide-react";
import mirraLogo from "../assets/mirra-logo.svg";
import type { BinaryStatus } from "../types/mirra";

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  binaryStatus: BinaryStatus | null;
}

export function AboutModal({ open, onClose, binaryStatus }: AboutModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div
      data-closed={!open || undefined}
      inert={!open}
      className="fade fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
    >
      <div className="from-about w-full max-w-md p-5 space-y-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
        <div className="flex items-center gap-3">
          <img src={mirraLogo} alt="" className="w-9 h-9" />
          <div className="flex-1">
            <h2
              id="about-modal-title"
              className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
            >
              About Mirra
            </h2>
            <p className="text-zinc-500 dark:text-zinc-400">v0.1.1, Apache License 2.0</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="self-start p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p>
          <strong>Mirra</strong> is an open-source desktop control center that wraps{" "}
          <code className="font-mono">scrcpy</code> and <code className="font-mono">adb</code> into a
          plug-and-play Android mirroring and DeX-style app launcher.
        </p>

        <p className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
          Built on top of <strong>scrcpy</strong> by Romain Vimont (Genymobile), licensed under the{" "}
          <strong>Apache License 2.0</strong>, and{" "}
          <strong>Android SDK Platform-Tools (adb)</strong> by Google LLC.
        </p>
        <a
          href="https://github.com/Genymobile/scrcpy"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          github.com/Genymobile/scrcpy
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>

        {binaryStatus && (
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Engine: {binaryStatus.scrcpyVersion ?? "Not detected"} · Source:{" "}
            {binaryStatus.bundledFound ? "Bundled sidecar" : "System PATH"}
          </p>
        )}
      </div>
    </div>
  );
}
