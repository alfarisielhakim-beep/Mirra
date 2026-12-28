use crate::models::AppSettings;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

pub fn settings_file_path(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_config_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let _ = fs::create_dir_all(&dir);
    dir.join("settings.json")
}

pub fn load_settings(app: &AppHandle) -> AppSettings {
    load_from(&settings_file_path(app))
}

pub fn save_settings(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    save_to(&settings_file_path(app), settings)
}

fn load_from(path: &Path) -> AppSettings {
    let Ok(raw) = fs::read(path) else {
        return AppSettings::default();
    };
    serde_json::from_slice(&raw).unwrap_or_else(|_| {
        // The next save would overwrite the unreadable file, so keep a copy the user can recover from.
        let _ = fs::rename(path, path.with_extension("json.bak"));
        AppSettings::default()
    })
}

fn save_to(path: &Path, settings: &AppSettings) -> Result<(), String> {
    let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    // Write to a second file first so a crash mid-write cannot truncate the real settings.
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| e.to_string())
}

fn exe_name(base: &str) -> String {
    if cfg!(windows) {
        format!("{base}.exe")
    } else {
        base.to_string()
    }
}

pub fn resolve_binary_dir(app: &AppHandle, custom_dir: Option<&str>) -> Option<PathBuf> {
    if let Some(dir) = custom_dir {
        let p = Path::new(dir);
        if p.join(exe_name("scrcpy")).exists() && p.join(exe_name("adb")).exists() {
            return Some(p.to_path_buf());
        }
    }

    if let Ok(res_dir) = app.path().resource_dir() {
        let candidate = res_dir.join("scrcpy");
        if candidate.join(exe_name("scrcpy")).exists() {
            return Some(candidate);
        }
    }

    // Dev fallback relative to project root
    let dev_candidates = [
        PathBuf::from("resources/scrcpy"),
        PathBuf::from("src-tauri/resources/scrcpy"),
    ];
    dev_candidates
        .into_iter()
        .find(|c| c.join(exe_name("scrcpy")).exists())
}

pub fn resolve_binaries(app: &AppHandle, custom_dir: Option<&str>) -> (String, String, bool) {
    if let Some(dir) = resolve_binary_dir(app, custom_dir) {
        let adb = dir.join(exe_name("adb")).to_string_lossy().to_string();
        let scrcpy = dir.join(exe_name("scrcpy")).to_string_lossy().to_string();
        (adb, scrcpy, true)
    } else {
        (exe_name("adb"), exe_name("scrcpy"), false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_survive_missing_fields_and_corruption() {
        let dir = std::env::temp_dir().join(format!("mirra-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("settings.json");

        fs::write(&path, r#"{"theme":"light","mirrorDefaults":{"maxFps":90},"appCompatMode":true}"#).unwrap();
        let loaded = load_from(&path);
        assert_eq!(loaded.theme, "light");
        assert_eq!(loaded.mirror_defaults.max_fps, 90);
        assert_eq!(loaded.mirror_defaults.audio_codec, "opus");
        assert!(loaded.minimize_to_tray);

        save_to(&path, &loaded).unwrap();
        assert_eq!(load_from(&path).mirror_defaults.max_fps, 90);

        fs::write(&path, "{\"theme\":\"li").unwrap();
        assert_eq!(load_from(&path).theme, "dark");
        assert_eq!(fs::read_to_string(dir.join("settings.json.bak")).unwrap(), "{\"theme\":\"li");

        fs::remove_dir_all(&dir).unwrap();
    }
}
