<div align="center">
  <img src="src-tauri/icons/icon.png" alt="Mirra logo" width="84" height="84" />
  <h1>Mirra</h1>
  <p>
    Mirror and control your Android phone from a Windows PC.<br />
    Built on <a href="https://github.com/Genymobile/scrcpy">scrcpy</a> with Tauri, Rust, and React.
  </p>

  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-4f46e5.svg" alt="Apache 2.0 License" /></a>
    <img src="https://img.shields.io/badge/Tauri-v2-24C8DB.svg" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Platform-Windows_x64-0078D6.svg" alt="Windows x64" />
    <a href="https://github.com/alfarisielhakim-beep/mirra/releases/tag/v0.1.3"><img src="https://img.shields.io/badge/Download-v0.1.3-10b981.svg" alt="Download Mirra v0.1.3" /></a>
  </p>

  <br />
  <img src="docs/preview.png" alt="Mirror tab with a selected phone, the Start Mirroring button, quality presets and option switches" width="820" />
</div>

## Screenshots

<p align="center">
  <img src="docs/preview-apps.png" alt="DeX Apps tab with a grid of phone apps" width="72%" />
  <img src="docs/preview-phone.png" alt="Phone window in demo mode" width="24%" />
</p>

<p align="center">
  <img src="docs/preview-wireless.png" alt="Wireless tab with a pairing QR code" width="49%" />
  <img src="docs/preview-light.png" alt="Mirror tab in the light theme" width="49%" />
</p>

Mobile Legends mirrored from a phone:

<p align="center">
  <img src="docs/preview-game-lobby.png" alt="Mobile Legends lobby running in Mirra" width="49%" />
  <img src="docs/preview-game.png" alt="Mobile Legends match running in Mirra" width="49%" />
</p>

## Why Mirra

`scrcpy` and `adb` are fast and reliable, but using them means typing IP addresses, remembering pairing ports, and looking up package IDs. Mirra puts both behind one window and remembers your settings, so you never have to open a terminal.

## Features

### Mirroring

- Pick a quality preset: Performance (720p, 4 Mbps), Balanced (1080p, 8 Mbps), or Ultra (1440p, 16 Mbps). Custom lets you set the resolution, FPS, and bitrate yourself.
- Phone audio plays on the PC. It uses Opus at 192k by default, adjustable from 64k to 320k.
- The borderless window has rounded corners and a corner grip for resizing. A small floating pill moves the window, takes PNG screenshots, and records MP4 video.
- Screenshots and recordings are saved on the PC, in `D:\Mirra Captures` or in `Pictures\Mirra Captures` if there is no `D:` drive. Recording does not use Android's own screen recorder.
- You can turn the phone screen off while mirroring, keep the phone awake, or keep the window on top. Gaming input uses the UHID mode built into `scrcpy`.

### Phone apps on the PC

The DeX Apps tab lists the apps on your phone, with their icons where Mirra can read them. Click one to open it in a window on the PC, and pin the ones you use most. Apps run on the phone's main display, which avoids the decoder errors that virtual displays can cause.

### Files and APKs

Drop files on the Mirror tab or choose them from a dialog. APKs are installed on the phone, and everything else goes to `/sdcard/Download`.

To paste an image from the PC, copy it or take a screenshot, click the mirror window, and press Ctrl+V. The phone app has to accept pasted images.

### Wi-Fi

- **Switch to Wi-Fi** moves a USB connection to Wi-Fi in one click. Auto-handoff can do it whenever you plug in a phone.
- On Android 11 or newer you can pair by scanning a QR code. If your network blocks mDNS, enter the IP address and 6-digit code by hand.

### Everything else

- The sidebar shows each USB and Wi-Fi phone with its Android version, battery level, and connection type. It refreshes every 2 seconds.
- By default, closing the window keeps Mirra in the system tray. Quitting from the tray also stops every `scrcpy` process it started.
- Demo mode in Settings lets you look around without a phone.

Android does not allow capturing protected screens, so banking apps and view-once photos appear black.

See [CHANGELOG.md](CHANGELOG.md) for recent changes and fixes.

## Architecture

```mermaid
flowchart LR
    UI["React + TypeScript + Tailwind UI"] <-->|"Tauri Commands & Events"| Rust["Tauri v2 Rust Backend"]
    Rust --> ADB["Bundled adb.exe"]
    Rust --> SCRCPY["Bundled scrcpy.exe + scrcpy-server"]
    Rust --> MDNS["mDNS UDP 224.0.0.251:5353"]
```

## Project layout

```text
├── .github/                  # Issue templates
├── scripts/
│   └── fetch-scrcpy.ps1      # Downloads the pinned scrcpy 5.1 Win64 bundle and checks its SHA-256
├── src/                      # React + TypeScript + Tailwind frontend
│   ├── components/           # Sidebar, MirrorPanel, AppDrawer, WirelessPanel, Settings
│   ├── lib/                  # Typed Tauri command & event bindings
│   └── types/                # Shared TypeScript interfaces
├── src-tauri/                # Tauri v2 Rust backend
│   ├── resources/scrcpy/     # Bundled scrcpy + adb (gitignored)
│   └── src/                  # adb.rs, scrcpy.rs, network.rs, tray.rs, config.rs
├── LICENSE                   # Apache 2.0
└── THIRD_PARTY_NOTICES.md    # Genymobile scrcpy & Android Platform-Tools notices
```

## Installation

### Requirements

- Windows 10 or 11 (x64) with Microsoft Edge WebView2, which Windows 11 already includes
- An Android phone with **Developer options** and **USB debugging** turned on (QR pairing needs Android 11 or newer)
- To build from source: Node.js 20+, Rust (`stable`), and a C/C++ toolchain (`x86_64-pc-windows-gnu` or MSVC)

### Option 1: Windows installer (recommended)

1. Download `Mirra_0.1.3_x64-setup.exe` from the [v0.1.3 release](https://github.com/alfarisielhakim-beep/mirra/releases/tag/v0.1.3). It includes `scrcpy` and `adb`.
2. Run the installer and open Mirra.
3. Connect your phone over USB, or pair it in the **Wireless** tab.

### Option 2: Build and run from source

1. Clone the repository:
   ```powershell
   git clone https://github.com/alfarisielhakim-beep/mirra.git
   cd mirra
   ```
2. Download `scrcpy` and `adb` into `src-tauri/resources/scrcpy/`, which Git ignores:
   ```powershell
   npm run fetch-scrcpy
   ```
3. Install the frontend packages:
   ```powershell
   npm install
   ```
4. Run in development mode:
   ```powershell
   npm run tauri dev
   ```
5. Or build the release executable and installer:
   ```powershell
   npm run tauri build
   ```
   The binary ends up at `src-tauri/target/release/mirra.exe`, or in your `CARGO_TARGET_DIR` if you set one.

## Upstream projects

Mirra is licensed under the [Apache License 2.0](LICENSE) and relies on these projects:

- [`Genymobile/scrcpy`](https://github.com/Genymobile/scrcpy) by Romain Vimont (Genymobile) does the screen mirroring. It is licensed under Apache License 2.0, and `scripts/fetch-scrcpy.ps1` downloads it from the official GitHub releases.
- [Android SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) by Google LLC / AOSP provides `adb`. It is licensed under Apache License 2.0 and comes with the official `scrcpy` release for Windows.
- The app itself uses [Tauri v2](https://v2.tauri.app), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com), and [Lucide Icons](https://lucide.dev).

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for full license notices.

## Contributors

- **Alfarisiel** ([`@alfarisielhakim-beep`](https://github.com/alfarisielhakim-beep))
- **Google Antigravity** (AI coding assistant)
