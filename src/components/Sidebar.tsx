import {
  BatteryCharging,
  FlaskConical,
  Info,
  RefreshCw,
  Smartphone,
  Usb,
  Wifi,
} from "lucide-react";
import mirraLogo from "../assets/mirra-logo.svg";
import type { DeviceInfo } from "../types/mirra";
import { Indicator } from "./Indicator";

interface SidebarProps {
  devices: DeviceInfo[];
  selectedSerial: string | null;
  onSelectDevice: (serial: string) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  mockMode: boolean;
  onOpenAbout: () => void;
}

export function Sidebar({
  devices,
  selectedSerial,
  onSelectDevice,
  onRefresh,
  isRefreshing,
  mockMode,
  onOpenAbout,
}: SidebarProps) {
  return (
    <aside className="w-64 shrink-0 border-r border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-[#171d26] flex flex-col select-none">
      {/* Brand Header */}
      {/* Children ignore the pointer so every press lands on the drag region itself */}
      <div
        data-tauri-drag-region
        className="h-14 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800/80 *:pointer-events-none"
      >
        <div className="flex items-center gap-2.5">
          <img src={mirraLogo} alt="" className="w-7 h-7 rounded-md shadow-glow" />
          <span className="text-sm font-semibold tracking-tight">Mirra</span>
        </div>
        {mockMode && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
            <FlaskConical className="w-2.5 h-2.5" aria-hidden="true" />
            Demo
          </span>
        )}
      </div>

      {/* Devices Header */}
      <div className="px-4 pt-3 pb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          Devices{devices.length > 1 ? ` (${devices.length})` : ""}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh ADB devices"
          title="Refresh ADB devices"
          className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Device List */}
      <div className="relative flex-1 overflow-y-auto px-2.5 space-y-1 pb-3">
        <Indicator className="rounded-xl border border-indigo-500/50 bg-white dark:bg-zinc-900 shadow-glow" />
        {devices.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <Smartphone className="w-6 h-6 mx-auto text-zinc-500 dark:text-zinc-400 mb-2" aria-hidden="true" />
            <p className="text-xs font-medium">No device detected</p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
              Plug in with USB debugging on.
            </p>
          </div>
        ) : (
          devices.map((device) => {
            const isSelected = device.serial === selectedSerial;
            const isReady = device.state === "device";
            return (
              <button
                key={device.serial}
                onClick={() => onSelectDevice(device.serial)}
                title={device.manufacturer || undefined}
                data-active={isSelected || undefined}
                className={`relative w-full text-left px-2.5 py-2 rounded-xl border border-transparent flex items-start justify-between gap-2 ${
                  isSelected ? "" : "hover:bg-zinc-200/50 dark:hover:bg-zinc-900/60"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isReady
                          ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]"
                          : "bg-amber-500"
                      }`}
                    />
                    <span className="text-xs font-semibold truncate">{device.model}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 pl-3">
                    <span className="truncate">
                      {device.manufacturer
                        ? `Android ${device.androidVersion || "?"}`
                        : device.state}
                    </span>
                    {device.batteryLevel !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        {device.isCharging && (
                          <BatteryCharging className="w-3.5 h-3.5 shrink-0 text-emerald-500" aria-label="Charging" />
                        )}
                        <span>{device.batteryLevel}%</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Transport Badge */}
                <span
                  className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                    device.transport === "wifi"
                      ? "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20"
                      : device.transport === "mock"
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                      : "bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-300/60 dark:border-zinc-700"
                  }`}
                >
                  {device.transport === "wifi" ? (
                    <Wifi className="w-2.5 h-2.5" aria-hidden="true" />
                  ) : device.transport === "mock" ? (
                    <FlaskConical className="w-2.5 h-2.5" aria-hidden="true" />
                  ) : (
                    <Usb className="w-2.5 h-2.5" aria-hidden="true" />
                  )}
                  {device.transport === "wifi"
                    ? "Wi-Fi"
                    : device.transport === "mock"
                    ? "Demo"
                    : "USB"}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Footer Credits Trigger */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800/80">
        <button
          onClick={onOpenAbout}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60"
        >
          <span className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            About
          </span>
          <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">v0.1.2</span>
        </button>
      </div>
    </aside>
  );
}
