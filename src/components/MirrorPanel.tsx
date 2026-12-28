import { useEffect, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  AlertCircle,
  AppWindow,
  CheckCircle2,
  FileUp,
  FolderOpen,
  Gamepad2,
  Layers,
  MonitorOff,
  Play,
  Sliders,
  Sun,
  UploadCloud,
  Volume2,
  VolumeX,
  Wifi,
} from "lucide-react";
import { api } from "../lib/tauri";
import { Advanced } from "./Advanced";
import { Segmented } from "./Segmented";
import { Slider } from "./Slider";
import { Switch } from "./Switch";
import type {
  DeviceInfo,
  MirrorConfig,
  QualityPreset,
  TransferResult,
} from "../types/mirra";

interface MirrorPanelProps {
  device: DeviceInfo | null;
  config: MirrorConfig;
  onChangeConfig: (next: MirrorConfig) => void;
  onStartMirror: () => void;
  isStarting: boolean;
  onTransferFile: (path: string) => Promise<TransferResult>;
  onSwitchToWifi: () => void;
  isSwitchingWifi: boolean;
}

const PRESETS: Record<
  Exclude<QualityPreset, "custom">,
  { maxSize: number; maxFps: number; bitrateMbps: number }
> = {
  performance: { maxSize: 720, maxFps: 60, bitrateMbps: 4 },
  balanced: { maxSize: 1080, maxFps: 60, bitrateMbps: 8 },
  ultra: { maxSize: 1440, maxFps: 60, bitrateMbps: 16 },
};

const summarize = (q: { maxSize: number; maxFps: number; bitrateMbps: number }) =>
  `${q.maxSize === 0 ? "Native" : `${q.maxSize}p`} · ${q.maxFps} fps · ${q.bitrateMbps} Mbps`;

const PRESET_OPTIONS = [
  { id: "performance", label: "Performance", title: summarize(PRESETS.performance) },
  { id: "balanced", label: "Balanced", title: summarize(PRESETS.balanced) },
  { id: "ultra", label: "Ultra", title: summarize(PRESETS.ultra) },
  { id: "custom", label: "Custom", title: "Manual tuning" },
] as const;

const TOGGLES = [
  { key: "borderless", label: "Borderless", hint: "Hide the title bar", icon: AppWindow },
  { key: "audioEnabled", label: "Audio", hint: "Play phone audio on this PC", icon: Volume2 },
  { key: "turnScreenOff", label: "Turn screen off", hint: "Save phone battery", icon: MonitorOff },
  { key: "gamingInput", label: "Gaming input", hint: "UHID keyboard and gamepad", icon: Gamepad2 },
  { key: "stayAwake", label: "Stay awake", hint: "Stop the phone from sleeping", icon: Sun },
  { key: "alwaysOnTop", label: "Always on top", hint: "Keep the mirror window above other apps", icon: Layers },
] as const;

export function MirrorPanel({
  device,
  config,
  onChangeConfig,
  onStartMirror,
  isStarting,
  onTransferFile,
  onSwitchToWifi,
  isSwitchingWifi,
}: MirrorPanelProps) {
  const [isDragHover, setIsDragHover] = useState(false);
  const [transferBusy, setTransferBusy] = useState(false);
  const [lastTransfer, setLastTransfer] = useState<TransferResult | null>(null);
  // Only a fresh pick eases open, not every visit to the tab
  const [pickedCustom, setPickedCustom] = useState(false);

  const deviceRef = useRef(device);
  const transferRef = useRef(onTransferFile);
  deviceRef.current = device;
  transferRef.current = onTransferFile;

  const processPaths = async (paths: string[]) => {
    if (!paths.length || !deviceRef.current) return;
    // Keep the whole batch on this device even if the user selects another one meanwhile.
    const transfer = transferRef.current;
    const failures: string[] = [];
    let last: TransferResult | null = null;
    setTransferBusy(true);
    for (const p of paths) {
      const name = p.split(/[\\/]/).pop() ?? p;
      try {
        last = await transfer(p);
        if (!last.success) failures.push(`${name}: ${last.message}`);
      } catch (err) {
        failures.push(`${name}: ${String(err)}`);
      }
    }
    setTransferBusy(false);

    if (failures.length > 0) {
      const summary =
        paths.length > 1 ? `${failures.length} of ${paths.length} items failed. ` : "";
      setLastTransfer({
        success: false,
        kind: "file",
        filename: "",
        message: summary + failures.join("; "),
      });
    } else if (last) {
      setLastTransfer(
        paths.length > 1
          ? { ...last, message: `Transferred ${paths.length} items` }
          : last
      );
    }
  };

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent(async (event) => {
        if (event.payload.type === "over" || event.payload.type === "enter") {
          setIsDragHover(true);
        } else if (event.payload.type === "leave") {
          setIsDragHover(false);
        } else if (event.payload.type === "drop") {
          setIsDragHover(false);
          await processPaths(event.payload.paths ?? []);
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleBrowseFiles = async () => {
    if (!device || !isReady) return;
    const picked = await api.pickFiles();
    if (picked.length > 0) {
      await processPaths(picked);
    }
  };

  if (!device) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-6">
        <Sliders className="w-8 h-8 text-zinc-500 dark:text-zinc-400 mb-3" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Select or connect an Android device
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-1.5 leading-relaxed text-balance">
          Use USB with debugging on, pair over <span className="whitespace-nowrap">Wi-Fi</span>, or turn on Demo mode in Settings.
        </p>
      </div>
    );
  }

  const isReady = device.state === "device";
  const canSwitchWifi =
    (device.transport === "usb" || device.transport === "mock") && isReady;

  const selectPreset = (preset: QualityPreset) => {
    if (preset === "custom") {
      setPickedCustom(true);
      onChangeConfig({ ...config, preset: "custom" });
      return;
    }
    const p = PRESETS[preset];
    onChangeConfig({
      ...config,
      preset,
      maxSize: p.maxSize,
      maxFps: p.maxFps,
      bitrateMbps: p.bitrateMbps,
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {device.model}
            </h2>
            <span
              className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                isReady
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
              }`}
            >
              {isReady ? "Ready" : device.state}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">
            {device.serial}
            {device.ipAddress ? ` · ${device.ipAddress}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {canSwitchWifi && (
            <button
              type="button"
              onClick={onSwitchToWifi}
              disabled={isSwitchingWifi}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 disabled:opacity-50"
            >
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              {isSwitchingWifi ? "Switching..." : "Switch to Wi-Fi"}
            </button>
          )}
          <button
            type="button"
            onClick={onStartMirror}
            disabled={!isReady || isStarting}
            className="morph inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-glow disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            {isStarting ? "Launching..." : "Start Mirroring"}
          </button>
        </div>
      </div>

      <section className="p-4 rounded-2xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
        <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Quality</h3>
        <Segmented
          label="Stream quality"
          options={PRESET_OPTIONS}
          value={config.preset}
          onChange={selectPreset}
          stretch
        />
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{summarize(config)}</p>

        {config.preset === "custom" && (
          <div className={pickedCustom ? "grow-in" : undefined}>
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Max resolution
                </label>
                <select
                  aria-label="Max resolution"
                  value={config.maxSize}
                  onChange={(e) =>
                    onChangeConfig({ ...config, maxSize: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  <option value={0}>Native</option>
                  <option value={720}>720p</option>
                  <option value={1080}>1080p</option>
                  <option value={1440}>1440p</option>
                  <option value={2160}>4K (2160p)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Max FPS ({config.maxFps})
                </label>
                <Slider
                  aria-label="Max FPS"
                  min={30}
                  max={120}
                  step={15}
                  value={config.maxFps}
                  onChange={(e) =>
                    onChangeConfig({ ...config, maxFps: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Bitrate ({config.bitrateMbps} Mbps)
                </label>
                <Slider
                  aria-label="Video bitrate in Mbps"
                  min={2}
                  max={32}
                  step={2}
                  value={config.bitrateMbps}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      bitrateMbps: Number(e.target.value),
                    })
                  }
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="px-4 py-2 rounded-2xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 grid grid-cols-2 gap-x-10">
        {TOGGLES.map(({ key, label, hint, icon }) => {
          const Icon = key === "audioEnabled" && !config.audioEnabled ? VolumeX : icon;
          return (
            <label
              key={key}
              title={hint}
              className="flex items-center gap-2.5 py-2 text-xs font-medium cursor-pointer"
            >
              <Icon className="w-4 h-4 shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <Switch
                checked={config[key]}
                label={label}
                onToggle={() => onChangeConfig({ ...config, [key]: !config[key] })}
              />
            </label>
          );
        })}
      </div>

      <Advanced>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs">Video codec</span>
          <Segmented
            label="Video codec"
            options={[
              { id: "h264", label: "H264" },
              { id: "h265", label: "H265" },
            ]}
            value={config.videoCodec}
            onChange={(videoCodec) => onChangeConfig({ ...config, videoCodec })}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs">Audio codec</span>
          <Segmented
            label="Audio codec"
            options={[
              { id: "opus", label: "Opus" },
              { id: "aac", label: "AAC" },
            ]}
            value={config.audioCodec}
            onChange={(audioCodec) => onChangeConfig({ ...config, audioCodec })}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs">Audio bitrate ({config.audioBitRate ?? 192}k)</span>
          <Slider
            aria-label="Audio bitrate in kbps"
            min={64}
            max={320}
            step={32}
            disabled={!config.audioEnabled}
            value={config.audioBitRate ?? 192}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                audioBitRate: Number(e.target.value),
              })
            }
            className="w-40"
          />
        </div>
      </Advanced>

      <div
        className={`px-4 py-2.5 rounded-2xl border border-dashed transition-colors ${
          isDragHover
            ? "border-indigo-500 bg-indigo-500/10 dark:bg-indigo-950"
            : "border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/90"
        }`}
      >
        <div
          className="flex items-center gap-2.5"
          title="Files go to /sdcard/Download. APK packages install automatically."
        >
          {transferBusy ? (
            <FileUp className="w-4 h-4 shrink-0 text-indigo-500 dark:text-indigo-400 animate-bounce" aria-hidden="true" />
          ) : (
            <UploadCloud className="w-4 h-4 shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
          )}
          <span className="flex-1 text-xs font-medium">
            {transferBusy ? "Transferring to device..." : "Drop files or APKs here"}
          </span>
          <button
            type="button"
            onClick={handleBrowseFiles}
            disabled={!isReady || transferBusy}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 disabled:opacity-50"
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Choose files
          </button>
        </div>

        {lastTransfer && (
          <div
            role="status"
            className={`appear mt-2 px-3 py-2 rounded-lg text-xs flex items-center gap-2 ${
              lastTransfer.success
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
            }`}
          >
            {lastTransfer.success ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words">{lastTransfer.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}