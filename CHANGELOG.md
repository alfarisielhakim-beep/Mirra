# Changelog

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
