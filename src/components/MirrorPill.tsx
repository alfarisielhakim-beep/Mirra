import { useEffect, useRef, useState } from "react";
import { Camera, Check, Circle, GripHorizontal, Square, X } from "lucide-react";
import { api, events } from "../lib/tauri";

interface MirrorPillProps {
  sessionId: string;
  deviceName: string;
}

export function MirrorPill({ sessionId, deviceName }: MirrorPillProps) {
  const [shotDone, setShotDone] = useState(false);
  const [shotBusy, setShotBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recBusy, setRecBusy] = useState(false);
  const [captureFailed, setCaptureFailed] = useState(false);
  const shotTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    return () => {
      if (shotTimerRef.current !== null) {
        window.clearTimeout(shotTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const unlisten = events.onRecordingEnded((ended) => {
      if (ended.sessionId !== sessionId) return;
      setIsRecording(false);
      if (!ended.saved) setCaptureFailed(true);
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, [sessionId]);

  // The main window may be hidden in the tray, so failures must show on the pill too.
  useEffect(() => {
    if (!captureFailed) return;
    const timer = window.setTimeout(() => setCaptureFailed(false), 3000);
    return () => window.clearTimeout(timer);
  }, [captureFailed]);

  const handleScreenshot = async () => {
    if (!sessionId || shotBusy) return;
    setShotBusy(true);
    try {
      await api.captureSessionScreenshot(sessionId);
      setShotDone(true);
      if (shotTimerRef.current !== null) {
        window.clearTimeout(shotTimerRef.current);
      }
      shotTimerRef.current = window.setTimeout(() => setShotDone(false), 1500);
    } catch {
      setCaptureFailed(true);
    } finally {
      setShotBusy(false);
    }
  };

  const handleToggleRecord = async () => {
    if (!sessionId || recBusy) return;
    setRecBusy(true);
    try {
      const res = await api.toggleSessionRecording(sessionId);
      setIsRecording(res.recording);
    } catch {
      setIsRecording(false);
      setCaptureFailed(true);
    } finally {
      setRecBusy(false);
    }
  };

  const handleClose = () => {
    if (sessionId) {
      void api.stopSession(sessionId);
    }
  };

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-transparent select-none overflow-hidden">
      <div
        data-tauri-drag-region
        title={`Drag to move ${deviceName}`}
        className="h-6 px-2.5 rounded-full bg-zinc-950/90 border border-white/15 text-zinc-200 shadow-lg flex items-center gap-1.5 cursor-grab active:cursor-grabbing"
      >
        <GripHorizontal
          data-tauri-drag-region
          className="w-3.5 h-3.5 text-zinc-400 shrink-0 pointer-events-none"
          aria-hidden="true"
        />
        <span
          data-tauri-drag-region
          role="status"
          className={`text-[11px] font-medium tracking-tight truncate max-w-[92px] pointer-events-none ${
            captureFailed ? "text-rose-300" : ""
          }`}
        >
          {captureFailed ? "Capture failed" : deviceName}
        </span>
        <button
          type="button"
          onClick={handleScreenshot}
          disabled={shotBusy}
          aria-label="Take screenshot"
          title="Save PNG screenshot"
          className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
            shotDone
              ? "text-emerald-400 bg-emerald-500/20"
              : "text-zinc-300 hover:text-white hover:bg-white/15"
          }`}
        >
          {shotDone ? (
            <Check className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Camera className="w-3 h-3" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={handleToggleRecord}
          disabled={recBusy}
          aria-label={isRecording ? "Stop recording" : "Start recording"}
          title={isRecording ? "Stop MP4 recording" : "Record screen to MP4"}
          className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
            isRecording
              ? "text-rose-400 bg-rose-500/25 animate-pulse"
              : "text-rose-400 hover:text-rose-300 hover:bg-white/15"
          }`}
        >
          {isRecording ? (
            <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
          ) : (
            <Circle className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close mirror window"
          title="Close mirror"
          className="w-4 h-4 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
