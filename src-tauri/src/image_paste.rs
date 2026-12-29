//! Ctrl+V with an image on the PC clipboard, pressed in a mirror window, pastes the image on the phone.
//! `scrcpy` only syncs text and would overwrite the phone clipboard with an empty string.

use crate::adb::run_adb_with_timeout;
use crate::AppState;
use std::ffi::c_void;
use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

/// Source and build script are in `src-tauri/clip-helper`.
const CLIP_HELPER: &[u8] = include_bytes!("../clip-helper/clip-helper.jar");
const REMOTE_HELPER: &str = "/data/local/tmp/mirra-clip-helper.jar";
/// Must be a media folder: apps can only read a pasted image through its MediaStore entry.
const REMOTE_DIR: &str = "/storage/emulated/0/Pictures/Mirra";
const ADB_LIMIT: Duration = Duration::from_secs(30);

const CF_BITMAP: u32 = 2;
const CF_UNICODETEXT: u32 = 13;
const HOTKEY_ID: i32 = 1;
const MOD_CONTROL_NOREPEAT: u32 = 0x4002;
const VK_V: u32 = 0x56;
const WM_HOTKEY: u32 = 0x0312;
const QS_HOTKEY: u32 = 0x0080;
const PM_REMOVE: u32 = 1;

#[repr(C)]
struct Msg {
    hwnd: isize,
    message: u32,
    w_param: usize,
    l_param: isize,
    time: u32,
    x: i32,
    y: i32,
}

#[link(name = "user32")]
extern "system" {
    fn GetForegroundWindow() -> isize;
    fn GetWindowThreadProcessId(hwnd: isize, pid: *mut u32) -> u32;
    fn RegisterHotKey(hwnd: isize, id: i32, modifiers: u32, vk: u32) -> i32;
    fn UnregisterHotKey(hwnd: isize, id: i32) -> i32;
    fn MsgWaitForMultipleObjects(
        count: u32,
        handles: *const isize,
        wait_all: i32,
        millis: u32,
        mask: u32,
    ) -> u32;
    fn PeekMessageW(msg: *mut Msg, hwnd: isize, min: u32, max: u32, remove: u32) -> i32;
    fn IsClipboardFormatAvailable(format: u32) -> i32;
    fn OpenClipboard(hwnd: isize) -> i32;
    fn GetClipboardData(format: u32) -> isize;
    fn CloseClipboard() -> i32;
}

#[repr(C)]
struct GdiplusStartupInput {
    version: u32,
    debug_callback: usize,
    suppress_background_thread: i32,
    suppress_external_codecs: i32,
}

#[repr(C)]
struct Guid(u32, u16, u16, [u8; 8]);

const PNG_ENCODER: Guid = Guid(
    0x557cf406,
    0x1a04,
    0x11d3,
    [0x9a, 0x73, 0x00, 0x00, 0xf8, 0x1e, 0xf3, 0x2e],
);

#[link(name = "gdiplus")]
extern "system" {
    fn GdiplusStartup(
        token: *mut usize,
        input: *const GdiplusStartupInput,
        output: *mut c_void,
    ) -> i32;
    fn GdiplusShutdown(token: usize);
    fn GdipCreateBitmapFromHBITMAP(bitmap: isize, palette: isize, image: *mut *mut c_void) -> i32;
    fn GdipSaveImageToFile(
        image: *mut c_void,
        path: *const u16,
        encoder: *const Guid,
        params: *const c_void,
    ) -> i32;
    fn GdipDisposeImage(image: *mut c_void) -> i32;
}

/// Claims Ctrl+V only while a mirror is in front and the clipboard holds an image without text,
/// so every other app and every text paste keeps the normal shortcut.
pub fn spawn_watcher(app: AppHandle) {
    std::thread::spawn(move || {
        let sessions = app.state::<AppState>().sessions.clone();
        let mut claimed = false;
        loop {
            let wanted = sessions.device_for_process(foreground_pid()).is_some() && image_only();
            if wanted && !claimed {
                claimed = unsafe { RegisterHotKey(0, HOTKEY_ID, MOD_CONTROL_NOREPEAT, VK_V) } != 0;
            } else if !wanted && claimed {
                unsafe { UnregisterHotKey(0, HOTKEY_ID) };
                claimed = false;
            }

            unsafe { MsgWaitForMultipleObjects(0, std::ptr::null(), 0, 100, QS_HOTKEY) };
            let mut msg: Msg = unsafe { std::mem::zeroed() };
            while unsafe { PeekMessageW(&mut msg, 0, WM_HOTKEY, WM_HOTKEY, PM_REMOVE) } != 0 {
                if let Some(serial) = sessions.device_for_process(foreground_pid()) {
                    paste_in_background(&app, serial);
                }
            }
        }
    });
}

fn foreground_pid() -> u32 {
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(GetForegroundWindow(), &mut pid) };
    pid
}

fn image_only() -> bool {
    unsafe {
        IsClipboardFormatAvailable(CF_BITMAP) != 0
            && IsClipboardFormatAvailable(CF_UNICODETEXT) == 0
    }
}

fn paste_in_background(app: &AppHandle, serial: String) {
    static BUSY: AtomicBool = AtomicBool::new(false);
    if BUSY.swap(true, Ordering::AcqRel) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        if let Err(e) = paste_image(&app, &serial) {
            let _ = app.emit("session-error", format!("Could not paste the image: {e}"));
        }
        BUSY.store(false, Ordering::Release);
    });
}

fn paste_image(app: &AppHandle, serial: &str) -> Result<(), String> {
    let custom_dir = {
        let state = app.state::<AppState>();
        let settings = state.settings.lock().unwrap();
        settings.custom_scrcpy_dir.clone()
    };
    let (adb_path, _, _) = crate::config::resolve_binaries(app, custom_dir.as_deref());

    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let name = format!("paste_{stamp}.png");
    let image = std::env::temp_dir().join(format!("mirra_{name}"));
    let helper = std::env::temp_dir().join("mirra-clip-helper.jar");

    let result = save_clipboard_png(&image)
        .and_then(|_| fs::write(&helper, CLIP_HELPER).map_err(|e| e.to_string()))
        .and_then(|_| {
            let remote = format!("{REMOTE_DIR}/{name}");
            let adb = |args: &[&str]| {
                run_adb_with_timeout(&adb_path, &[&["-s", serial], args].concat(), ADB_LIMIT)
            };
            adb(&["push", &image.to_string_lossy(), &remote])?;
            adb(&["push", &helper.to_string_lossy(), REMOTE_HELPER])?;
            adb(&["shell", &paste_script(&remote)])
        });
    let _ = fs::remove_file(&image);
    let _ = fs::remove_file(&helper);
    result
        .map(|_| ())
        .map_err(|e| e.lines().next().unwrap_or("unknown error").to_string())
}

/// Copies older than a day are removed. Newer ones stay, because an unsent message may still point to them.
fn paste_script(remote: &str) -> String {
    // Android 11 and newer index the pushed file on their own. The scan costs another second, so it is a fallback.
    format!(
        "find {REMOTE_DIR} -name 'paste_*.png' -mmin +1440 -delete 2>/dev/null; \
         media_id() {{ content query --uri content://media/external/images/media --projection _id \
         --where \"_data='{remote}'\" | sed -n 's/.*_id=\\([0-9]*\\).*/\\1/p'; }}; \
         id=$(media_id); \
         [ -n \"$id\" ] || {{ content call --uri content://media/ --method scan_file \
         --arg {remote} >/dev/null; id=$(media_id); }}; \
         [ -n \"$id\" ] || {{ echo 'the phone did not index the image' >&2; exit 1; }}; \
         CLASSPATH={REMOTE_HELPER} app_process / ClipImage \
         content://media/external/images/media/$id image/png && input keyevent KEYCODE_PASTE"
    )
}

fn save_clipboard_png(path: &Path) -> Result<(), String> {
    // Another app may hold the clipboard for a moment.
    let opened = (0..10).any(|_| {
        let ok = unsafe { OpenClipboard(0) } != 0;
        if !ok {
            std::thread::sleep(Duration::from_millis(30));
        }
        ok
    });
    if !opened {
        return Err("the clipboard is in use by another app".to_string());
    }
    // The bitmap belongs to the clipboard, so it must be read before closing it.
    let saved = unsafe { save_bitmap(GetClipboardData(CF_BITMAP), path) };
    unsafe { CloseClipboard() };
    saved
}

unsafe fn save_bitmap(bitmap: isize, path: &Path) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;

    if bitmap == 0 {
        return Err("the clipboard has no readable image".to_string());
    }
    let input = GdiplusStartupInput {
        version: 1,
        debug_callback: 0,
        suppress_background_thread: 0,
        suppress_external_codecs: 0,
    };
    let mut token = 0;
    if GdiplusStartup(&mut token, &input, std::ptr::null_mut()) != 0 {
        return Err("Windows could not start its image encoder".to_string());
    }
    let wide: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
    let mut image = std::ptr::null_mut();
    let mut status = GdipCreateBitmapFromHBITMAP(bitmap, 0, &mut image);
    if status == 0 {
        status = GdipSaveImageToFile(image, wide.as_ptr(), &PNG_ENCODER, std::ptr::null());
        GdipDisposeImage(image);
    }
    GdiplusShutdown(token);
    if status == 0 {
        Ok(())
    } else {
        Err(format!("the image could not be converted (GDI+ {status})"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[link(name = "gdi32")]
    extern "system" {
        fn CreateBitmap(w: i32, h: i32, planes: u32, bits: u32, data: *const c_void) -> isize;
        fn DeleteObject(object: isize) -> i32;
    }

    #[test]
    fn bitmap_is_saved_as_png() {
        let path = std::env::temp_dir().join(format!("mirra_png_test_{}.png", std::process::id()));
        let pixels = [0xff2050a0u32; 16];
        unsafe {
            let bitmap = CreateBitmap(4, 4, 1, 32, pixels.as_ptr().cast());
            save_bitmap(bitmap, &path).unwrap();
            DeleteObject(bitmap);
        }
        let png = fs::read(&path).unwrap();
        fs::remove_file(&path).unwrap();
        assert!(png.starts_with(b"\x89PNG"));
        assert_eq!(png[16..24], [0, 0, 0, 4, 0, 0, 0, 4]);
    }
}
