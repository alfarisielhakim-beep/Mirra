# Changelog

## v0.1.3 (2026-12-30)

### Added
- Paste images from the PC on the phone. Copy an image or take a screenshot on the PC, click the mirror window and press Ctrl+V. The image is saved to `Pictures/Mirra` on the phone and stays on its clipboard. Text paste works as before.

## v0.1.2 (2026-12-28)

### Added
- Short animations for buttons, tabs, switches, sliders, app tiles, the Advanced section and the About dialog. They only run on interaction and follow the Windows animation setting.

### Changed
- The main window has rounded corners and its own minimize, maximize and close buttons instead of the Windows title bar. Drag it by the top bar.

## v0.1.1 (2026-12-28)

### Changed
- New Moonlit look: blue-tinted dark theme with ice-blue accents and a still background scene behind the work area. Light mode uses the same palette.
- New Mirra logo for the app, installer, tray and mirror windows.
- Simpler interface. Quality is one row of choices, mirror options are a compact switch list, and codecs, audio bitrate and the `scrcpy` folder moved under **Advanced**. DeX Apps tiles show only the icon and name, with the package name on hover.
- Notifications appear at the bottom of the work area, so long messages no longer squeeze the tabs.
- Resolution presets now target the shorter side of the phone screen, so 1080p on a 1080x2400 phone streams at full resolution instead of 486x1080. DeX Apps windows and recordings follow the same rule.
- DeX Apps windows now respect **Turn Screen Off** and **Stay Awake**.
- Starting Mirra a second time brings the running window to the front instead of opening another copy.
- `scripts/fetch-scrcpy.ps1` downloads the pinned `scrcpy` 5.1 release and checks its SHA-256.

### Removed
- Unused virtual display settings. DeX Apps already always used the main display.

### Fixed
- QR pairing no longer stops about two seconds after the code appears. It now waits the full 90 seconds for the phone.
- The Mirror Pill and resize grip hide while the mirror is fullscreen, and no longer pull the window away from a monitor placed above the primary one.
- Mirrors and DeX Apps could not start after stopping a recording ("The handle is invalid", os error 6) until Mirra was restarted.
- The Mirror Pill could fail to appear when `scrcpy` opened its window very quickly.
- A Wi-Fi phone that stops responding no longer freezes the device list.
- Sending several files now names every file that failed.
- An unreadable settings file is kept as `settings.json.bak` instead of being overwritten.
- A failed app scan shows the error instead of "No matching apps found".
- Moving a settings slider no longer re-scans devices at every step.
- Toggles, sliders and inputs have names for screen readers, and the pin button is visible on keyboard focus.
- MP4 recordings are now closed properly by `scrcpy` instead of being killed after 4 seconds. Failed recordings and screenshots are reported on the pill and in the main window.
- Launching an app from **DeX Apps** no longer force-stops it first.
- Closing a demo window now ends its session. With **Minimize to System Tray** off, closing the main window quits Mirra.
- Refused wireless connections and pairings are reported as errors instead of success.
- **Switch to Wi-Fi** ignores mobile data and VPN addresses and retries slow phones. Auto-Handoff runs again after the cable is replugged.
- App icon lookup remembers apps without a usable icon, skips APKs over 100 MB, and removes leftover downloads at startup.

## v0.1.0 (2026-12-20)

### Added
- Quick **Screenshot (PNG)** and **Record (MP4)** buttons in the floating borderless Mirror Pill (saved to `D:\Mirra Captures` when available, with graceful `CTRL_C_EVENT` MP4 finalization).
- Custom Mirra taskbar icon applied to `scrcpy` mirror and app windows (`WM_SETICON` plus bundled `scrcpy.png`).
- **Opus** default audio codec with configurable audio bitrate (`64k-320k`, default `192k`) and `ABOVE_NORMAL` process priority for `scrcpy`.
- Batched ADB device polling (1 `adb shell` call per device instead of 5).
- Known Android `FLAG_SECURE` limitation note in Settings (explaining black screens on protected views such as WhatsApp view-once photos or banking apps).

### Changed
- Simplified **DeX Apps** toolbar: always enforces Clean Display, Single Window, and Main-Display Compatibility Mode by default to reduce clutter and prevent virtual-display decoder errors.

### Fixed
- Fixed intermittent disappearance and desync of the floating Mirror Pill and Resize Grip (extended Wi-Fi HWND lookup window to 18s, added live HWND recovery, and automatic position/size sync).

### Removed
- Removed the experimental custom Game Key Mapper (`game_input.rs`, `KeymapEditor`, `KeymapOverlay`, `keymap.ts`) based on testing feedback, keeping Mirra lightweight and relying on native `scrcpy` UHID Gaming Input.
