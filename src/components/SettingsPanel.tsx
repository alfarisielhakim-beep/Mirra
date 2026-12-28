import { useState } from "react";
import { FolderOpen } from "lucide-react";
import type { AppSettings, BinaryStatus } from "../types/mirra";
import { Advanced } from "./Advanced";
import { Segmented } from "./Segmented";
import { Switch } from "./Switch";

interface SettingsPanelProps {
  settings: AppSettings;
  binaryStatus: BinaryStatus | null;
  onUpdateSettings: (next: AppSettings) => void;
}

const SWITCHES = [
  {
    key: "mockMode",
    title: "Demo mode",
    description: "Preview Mirra without a phone.",
  },
  {
    key: "autoHandoffWifi",
    title: "Auto-handoff",
    description: "Switch to Wi-Fi when a USB device connects.",
  },
  {
    key: "minimizeToTray",
    title: "Minimize to tray",
    description: "Keep Mirra running after the window closes.",
  },
] as const;

export function SettingsPanel({
  settings,
  binaryStatus,
  onUpdateSettings,
}: SettingsPanelProps) {
  const [customPath, setCustomPath] = useState(
    settings.customScrcpyDir ?? ""
  );

  const toggle = (key: "mockMode" | "autoHandoffWifi" | "minimizeToTray") => {
    onUpdateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <section className="px-4 rounded-2xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
        <div className="py-3 flex items-center justify-between gap-4">
          <span className="text-xs font-semibold">Theme</span>
          <Segmented
            label="Theme"
            options={[
              { id: "dark", label: "Dark" },
              { id: "light", label: "Light" },
            ]}
            value={settings.theme}
            onChange={(theme) => onUpdateSettings({ ...settings, theme })}
          />
        </div>
        {SWITCHES.map(({ key, title, description }) => (
          <div key={key} className="py-3 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold">{title}</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                {description}
              </div>
            </div>
            <Switch checked={settings[key]} label={title} onToggle={() => toggle(key)} />
          </div>
        ))}
      </section>

      {binaryStatus && !binaryStatus.bundledFound && (
        <p className="px-4 py-3 rounded-2xl text-xs bg-amber-500/10 dark:bg-[color-mix(in_oklab,var(--color-amber-500)_10%,var(--color-zinc-900))] text-amber-600 dark:text-amber-400 border border-amber-500/20">
          Bundled scrcpy was not found. Mirra is using the system PATH.
        </p>
      )}

      <Advanced>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs">scrcpy and adb folder</span>
          {binaryStatus && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                binaryStatus.bundledFound
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
              }`}
            >
              {binaryStatus.scrcpyVersion ?? "Fallback PATH"}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            aria-label="Custom scrcpy and adb folder"
            value={customPath}
            onChange={(e) => setCustomPath(e.target.value)}
            placeholder="Optional: folder with scrcpy.exe and adb.exe"
            className="flex-1 px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400"
          />
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                customScrcpyDir: customPath.trim() || null,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10"
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Save
          </button>
        </div>
        {binaryStatus && (
          <p
            title={binaryStatus.scrcpyPath}
            className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate"
          >
            Active: {binaryStatus.scrcpyPath}
          </p>
        )}
      </Advanced>

      <p className="px-1 text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
        Protected screens, such as banking apps and view-once photos, appear black. Android does not allow capturing them.
      </p>
    </div>
  );
}
