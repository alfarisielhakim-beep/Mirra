import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  QrCode,
  RefreshCw,
  Unplug,
  Wifi,
  AlertCircle,
} from "lucide-react";
import { api, events } from "../lib/tauri";
import type {
  DeviceInfo,
  QrPairingSession,
  QrPairingStatus,
} from "../types/mirra";
import { Segmented } from "./Segmented";

interface WirelessPanelProps {
  devices: DeviceInfo[];
  onRefreshDevices: () => void;
  onToast: (msg: string) => void;
}

const CARD = "rounded-2xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800";
const INPUT =
  "w-full px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 placeholder:text-zinc-500 dark:placeholder:text-zinc-400";
const SUBMIT =
  "morph mt-auto w-full py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50";

export function WirelessPanel({
  devices,
  onRefreshDevices,
  onToast,
}: WirelessPanelProps) {
  const [mode, setMode] = useState<"qr" | "manual">("qr");
  const [qrSession, setQrSession] = useState<QrPairingSession | null>(null);
  const [qrStatus, setQrStatus] = useState<QrPairingStatus>({
    state: "idle",
    message: "Generate a code to start pairing.",
  });

  const [pairAddr, setPairAddr] = useState("");
  const [pairCode, setPairCode] = useState("");
  const [connectAddr, setConnectAddr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const listening = events.onQrPairingStatus((status) => {
      setQrStatus(status);
      if (status.state === "connected") {
        onRefreshDevices();
        onToast(status.message);
      }
    });

    return () => {
      listening.then((unlisten) => unlisten());
    };
  }, [onRefreshDevices, onToast]);

  // Kept apart from the listener: only leaving the tab may cancel a pairing, not a re-render
  useEffect(
    () => () => {
      api.cancelQrPairing().catch(() => {});
    },
    []
  );

  const startQr = async () => {
    try {
      const session = await api.startQrPairing();
      setQrSession(session);
    } catch (e) {
      onToast(String(e));
    }
  };

  const handleManualPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairAddr.trim() || !pairCode.trim()) return;
    setBusy(true);
    try {
      const out = await api.pairWirelessDevice({
        address: pairAddr.trim(),
        code: pairCode.trim(),
      });
      onToast(out || "Paired successfully! Now enter the Wireless Debugging IP:Port below to connect.");
      setPairCode("");
    } catch (err) {
      onToast(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDirectConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectAddr.trim()) return;
    setBusy(true);
    try {
      const out = await api.connectWirelessDevice({
        address: connectAddr.trim(),
      });
      onToast(out);
      onRefreshDevices();
    } catch (err) {
      onToast(String(err));
    } finally {
      setBusy(false);
    }
  };

  const wifiDevices = devices.filter((d) => d.transport === "wifi");
  const failed = qrStatus.state === "error" || qrStatus.state === "timeout";

  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <Segmented
        label="Pairing method"
        options={[
          { id: "qr", label: "QR code" },
          { id: "manual", label: "Manual" },
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === "qr" ? (
        <div className={`${CARD} p-5 flex flex-col sm:flex-row items-center gap-6`}>
          <div className="p-3 rounded-xl bg-white border border-zinc-200 shrink-0">
            {qrSession ? (
              <QRCodeSVG value={qrSession.qrPayload} size={164} />
            ) : (
              <div className="w-[164px] h-[164px] flex flex-col items-center justify-center text-zinc-500">
                <QrCode className="w-10 h-10 mb-2" aria-hidden="true" />
                <span className="text-[11px]">Ready to generate</span>
              </div>
            )}
          </div>

          <div className="flex-1 space-y-3">
            <ol className="list-decimal pl-4 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
              <li>Put the PC and phone (Android 11 or newer) on the same Wi-Fi.</li>
              <li>
                On the phone, open <strong>Developer options &rarr; Wireless debugging</strong>.
              </li>
              <li>
                Tap <strong>Pair device with QR code</strong> and scan.
              </li>
            </ol>

            <p
              className={`flex items-start gap-2 text-[11px] ${
                qrStatus.state === "connected"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : failed
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              {qrStatus.state === "connected" ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : failed ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Wifi
                  className={`w-3.5 h-3.5 shrink-0 ${
                    qrStatus.state === "listening" || qrStatus.state === "pairing"
                      ? "animate-pulse text-indigo-500 dark:text-indigo-400"
                      : ""
                  }`}
                  aria-hidden="true"
                />
              )}
              <span className="min-w-0 break-words">{qrStatus.message}</span>
            </p>

            <button
              type="button"
              onClick={startQr}
              className="morph inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              {qrSession ? "Regenerate QR code" : "Generate QR code"}
            </button>
          </div>
        </div>
      ) : (
        <div className={`${CARD} p-5 grid grid-cols-1 sm:grid-cols-2 gap-6`}>
          <form onSubmit={handleManualPair} className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold">1. Pair with code</h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              From &ldquo;Pair device with pairing code&rdquo;.
            </p>
            <input
              type="text"
              aria-label="Pairing IP address and port"
              value={pairAddr}
              onChange={(e) => setPairAddr(e.target.value)}
              placeholder="192.168.1.42:37123"
              className={INPUT}
            />
            <input
              type="text"
              aria-label="Pairing code"
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value)}
              placeholder="6-digit pairing code"
              className={INPUT}
            />
            <button type="submit" disabled={busy} className={SUBMIT}>
              Pair device
            </button>
          </form>

          <form onSubmit={handleDirectConnect} className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold">2. Connect</h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              The Wireless debugging address, or port 5555.
            </p>
            <input
              type="text"
              aria-label="Device IP address and port"
              value={connectAddr}
              onChange={(e) => setConnectAddr(e.target.value)}
              placeholder="192.168.1.42:5555"
              className={INPUT}
            />
            <button type="submit" disabled={busy} className={SUBMIT}>
              Connect
            </button>
          </form>
        </div>
      )}

      {wifiDevices.length > 0 && (
        <section className={`${CARD} px-5 pt-4 pb-2`}>
          <h3 className="text-xs font-semibold">Wireless connections</h3>
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {wifiDevices.map((d) => (
              <li key={d.serial} className="flex items-center justify-between gap-3 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-medium">{d.model}</span>
                  <span className="ml-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {d.serial}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await api.disconnectWirelessDevice({ address: d.serial });
                    onRefreshDevices();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-rose-700 dark:text-rose-400 hover:bg-rose-500/10"
                >
                  <Unplug className="w-3 h-3" aria-hidden="true" />
                  Disconnect
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
