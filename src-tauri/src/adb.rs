use crate::models::{DeviceInfo, DeviceTransport, TransferResult};
use std::io::Read;
use std::path::Path;
use std::process::{Command, Output, Stdio};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;
#[cfg(windows)]
const ABOVE_NORMAL_PRIORITY_CLASS: u32 = 0x00008000;

/// One unreachable Wi-Fi phone must not hold up the whole device list.
const DEVICE_QUERY_TIMEOUT: Duration = Duration::from_secs(5);
/// Longer because the first `adb devices` also starts the adb server.
const DEVICE_LIST_TIMEOUT: Duration = Duration::from_secs(15);

pub fn hidden_command(program: &str) -> Command {
    let mut cmd = Command::new(program);
    // Stopping a recording attaches to a console and leaves Mirra's own stdin handle invalid, so never inherit it.
    cmd.stdin(Stdio::null());
    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

pub fn hidden_command_priority(program: &str) -> Command {
    let mut cmd = hidden_command(program);
    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW | ABOVE_NORMAL_PRIORITY_CLASS);
    }
    cmd
}

pub fn run_adb_stdout(adb_path: &str, args: &[&str]) -> Result<String, String> {
    let output = hidden_command(adb_path)
        .args(args)
        .output()
        .map_err(|e| format!("Failed to execute adb ({adb_path}): {e}"))?;
    text_or_error(output)
}

pub fn run_adb_with_timeout(
    adb_path: &str,
    args: &[&str],
    limit: Duration,
) -> Result<String, String> {
    text_or_error(output_with_timeout(hidden_command(adb_path).args(args), limit)?)
}

/// Like `Command::output`, but kills the process once `limit` has passed.
pub fn output_with_timeout(cmd: &mut Command, limit: Duration) -> Result<Output, String> {
    let program = cmd.get_program().to_string_lossy().to_string();
    let mut child = cmd
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to start {program}: {e}"))?;
    let stdout = read_in_background(child.stdout.take());
    let stderr = read_in_background(child.stderr.take());

    let deadline = Instant::now() + limit;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if Instant::now() < deadline => std::thread::sleep(Duration::from_millis(20)),
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!("{program} did not respond within {}s", limit.as_secs()));
            }
        }
    };
    Ok(Output {
        status,
        stdout: stdout.join().unwrap_or_default(),
        stderr: stderr.join().unwrap_or_default(),
    })
}

fn read_in_background<R: Read + Send + 'static>(pipe: Option<R>) -> JoinHandle<Vec<u8>> {
    std::thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut pipe) = pipe {
            let _ = pipe.read_to_end(&mut buf);
        }
        buf
    })
}

fn text_or_error(output: Output) -> Result<String, String> {
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    } else {
        let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let out = String::from_utf8_lossy(&output.stdout).trim().to_string();
        Err(if err.is_empty() { out } else { err })
    }
}

struct BatchedDeviceProps {
    manufacturer: String,
    model: String,
    android_version: String,
    battery_level: Option<u8>,
    is_charging: bool,
    ip_address: Option<String>,
}

// Mobile data (rmnet) and VPN (tun) routes also carry a `src` address, but the PC cannot reach those.
fn parse_ip_route(section: &str) -> Option<String> {
    section.lines().find_map(|line| {
        let parts: Vec<&str> = line.split_whitespace().collect();
        let value_after = |key: &str| {
            let pos = parts.iter().position(|&p| p == key)?;
            parts.get(pos + 1).copied()
        };
        if !value_after("dev")?.starts_with("wlan") {
            return None;
        }
        value_after("src").map(str::to_string)
    })
}

fn parse_wm_size(out: &str) -> Option<(u32, u32)> {
    let size_of = |label: &str| {
        let (w, h) = out
            .lines()
            .find_map(|l| l.trim().strip_prefix(label))?
            .trim()
            .split_once('x')?;
        Some((w.parse().ok()?, h.parse().ok()?))
    };
    size_of("Override size:").or_else(|| size_of("Physical size:"))
}

fn long_side_limit(short_side_target: u32, (w, h): (u32, u32)) -> u32 {
    let (short, long) = (w.min(h), w.max(h));
    if short_side_target == 0 || short <= short_side_target {
        return 0;
    }
    (long * short_side_target).div_ceil(short)
}

/// Converts a "1080p" style target into a scrcpy `--max-size` value (0 = unlimited).
/// scrcpy caps the longer side, so passing 1080 directly would shrink a 1080x2400 phone to 486x1080.
pub fn max_size_for(adb_path: &str, serial: &str, short_side_target: u32) -> u32 {
    if short_side_target == 0 {
        return 0;
    }
    run_adb_with_timeout(adb_path, &["-s", serial, "shell", "wm", "size"], DEVICE_QUERY_TIMEOUT)
        .ok()
        .and_then(|out| parse_wm_size(&out))
        .map(|size| long_side_limit(short_side_target, size))
        .unwrap_or(short_side_target)
}

fn parse_battery_section(section: &str) -> (Option<u8>, bool) {
    let mut level: Option<u8> = None;
    let mut charging = false;

    for line in section.lines() {
        let trimmed = line.trim();
        if let Some(val) = trimmed.strip_prefix("level:") {
            if let Ok(parsed) = val.trim().parse::<u8>() {
                level = Some(parsed.min(100));
            }
        } else if trimmed == "AC powered: true"
            || trimmed == "USB powered: true"
            || trimmed == "Wireless powered: true"
        {
            charging = true;
        }
    }

    (level, charging)
}

fn fetch_batched_device_props(
    adb_path: &str,
    serial: &str,
    need_ip: bool,
) -> BatchedDeviceProps {
    let script = if need_ip {
        "getprop ro.product.manufacturer; echo __SEP__; getprop ro.product.model; echo __SEP__; getprop ro.build.version.release; echo __SEP__; dumpsys battery; echo __SEP__; ip route"
    } else {
        "getprop ro.product.manufacturer; echo __SEP__; getprop ro.product.model; echo __SEP__; getprop ro.build.version.release; echo __SEP__; dumpsys battery"
    };

    let Ok(raw) =
        run_adb_with_timeout(adb_path, &["-s", serial, "shell", script], DEVICE_QUERY_TIMEOUT)
    else {
        return BatchedDeviceProps {
            manufacturer: String::new(),
            model: String::new(),
            android_version: String::new(),
            battery_level: None,
            is_charging: false,
            ip_address: None,
        };
    };

    let sections: Vec<&str> = raw.split("__SEP__").collect();
    let manufacturer = sections.first().map(|s| s.trim()).unwrap_or("").to_string();
    let model = sections.get(1).map(|s| s.trim()).unwrap_or("").to_string();
    let android_version = sections.get(2).map(|s| s.trim()).unwrap_or("").to_string();
    let (battery_level, is_charging) = sections
        .get(3)
        .map(|s| parse_battery_section(s))
        .unwrap_or((None, false));
    let ip_address = if need_ip {
        sections.get(4).and_then(|s| parse_ip_route(s))
    } else {
        None
    };

    BatchedDeviceProps {
        manufacturer,
        model,
        android_version,
        battery_level,
        is_charging,
        ip_address,
    }
}

pub fn get_device_wifi_ip(adb_path: &str, serial: &str) -> Option<String> {
    let out = run_adb_stdout(adb_path, &["-s", serial, "shell", "ip", "route"]).ok()?;
    parse_ip_route(&out)
}

pub fn mock_devices() -> Vec<DeviceInfo> {
    vec![
        DeviceInfo {
            serial: "MOCK-USB-PIXEL9".to_string(),
            state: "device".to_string(),
            transport: DeviceTransport::Mock,
            model: "Pixel 9 Pro (Demo)".to_string(),
            manufacturer: "Google".to_string(),
            android_version: "15".to_string(),
            battery_level: Some(86),
            is_charging: true,
            ip_address: Some("192.168.1.42".to_string()),
        },
        DeviceInfo {
            serial: "192.168.1.58:5555".to_string(),
            state: "device".to_string(),
            transport: DeviceTransport::Mock,
            model: "Galaxy Tab S9 (Demo)".to_string(),
            manufacturer: "Samsung".to_string(),
            android_version: "14".to_string(),
            battery_level: Some(64),
            is_charging: false,
            ip_address: Some("192.168.1.58".to_string()),
        },
    ]
}

pub fn poll_devices(adb_path: &str, mock_mode: bool) -> Result<Vec<DeviceInfo>, String> {
    let mut devices = Vec::new();
    if mock_mode {
        devices.extend(mock_devices());
    }

    let raw = match run_adb_with_timeout(adb_path, &["devices", "-l"], DEVICE_LIST_TIMEOUT) {
        Ok(out) => out,
        Err(e) => {
            if mock_mode {
                return Ok(devices);
            }
            return Err(e);
        }
    };

    for line in raw.lines().skip(1) {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let parts: Vec<&str> = trimmed.split_whitespace().collect();
        if parts.len() < 2 {
            continue;
        }

        let serial = parts[0].to_string();
        let state = parts[1].to_string();
        let is_wifi = serial.contains(':') || serial.contains("_adb-tls-connect");
        let transport = if is_wifi {
            DeviceTransport::Wifi
        } else {
            DeviceTransport::Usb
        };

        let mut model_hint = String::new();
        for part in &parts[2..] {
            if let Some(m) = part.strip_prefix("model:") {
                model_hint = m.replace('_', " ");
            }
        }

        if state == "device" {
            let batched = fetch_batched_device_props(adb_path, &serial, !is_wifi);
            let ip_address = if is_wifi {
                serial.split(':').next().map(|s| s.to_string())
            } else {
                batched.ip_address
            };

            let model = if !batched.model.is_empty() {
                batched.model
            } else if !model_hint.is_empty() {
                model_hint
            } else {
                serial.clone()
            };

            devices.push(DeviceInfo {
                serial,
                state,
                transport,
                model,
                manufacturer: batched.manufacturer,
                android_version: batched.android_version,
                battery_level: batched.battery_level,
                is_charging: batched.is_charging,
                ip_address,
            });
        } else {
            devices.push(DeviceInfo {
                serial: serial.clone(),
                state,
                transport,
                model: if model_hint.is_empty() {
                    serial
                } else {
                    model_hint
                },
                manufacturer: String::new(),
                android_version: String::new(),
                battery_level: None,
                is_charging: false,
                ip_address: None,
            });
        }
    }

    Ok(devices)
}

pub fn push_file_or_install_apk(
    adb_path: &str,
    serial: &str,
    local_path: &str,
    is_mock: bool,
) -> TransferResult {
    let path = Path::new(local_path);
    let filename = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file")
        .to_string();

    let is_apk = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("apk"))
        .unwrap_or(false);

    let kind = if is_apk { "apk" } else { "file" }.to_string();

    if is_mock {
        return TransferResult {
            success: true,
            kind,
            filename: filename.clone(),
            message: if is_apk {
                format!("Demo: Installed {filename} on mock device")
            } else {
                format!("Demo: Pushed {filename} to /sdcard/Download/{filename}")
            },
        };
    }

    let result = if is_apk {
        run_adb_stdout(adb_path, &["-s", serial, "install", "-r", local_path])
    } else {
        let dest = format!("/sdcard/Download/{filename}");
        run_adb_stdout(adb_path, &["-s", serial, "push", local_path, &dest])
    };

    match result {
        Ok(_) => TransferResult {
            success: true,
            kind,
            filename: filename.clone(),
            message: if is_apk {
                format!("Installed {filename}")
            } else {
                format!("Saved to /sdcard/Download/{filename}")
            },
        },
        Err(err) => TransferResult {
            success: false,
            kind,
            filename,
            message: err,
        },
    }
}

pub fn switch_to_wifi(adb_path: &str, serial: &str) -> Result<String, String> {
    let ip = get_device_wifi_ip(adb_path, serial)
        .ok_or_else(|| "Device is not connected to a Wi-Fi network.".to_string())?;

    run_adb_stdout(adb_path, &["-s", serial, "tcpip", "5555"])?;

    let target = format!("{ip}:5555");
    let mut last_err = String::new();
    // adbd restarts after `tcpip`; slower phones need more than one second before they accept a connection.
    for _ in 0..3 {
        std::thread::sleep(Duration::from_secs(1));
        match connect_device(adb_path, &target) {
            Ok(_) => return Ok(target),
            Err(e) => last_err = e,
        }
    }
    Err(last_err)
}

// adb exits with code 0 even when a connection or pairing is refused, so only its text is reliable.
fn require_success(out: String, prefixes: &[&str]) -> Result<String, String> {
    if prefixes.iter().any(|p| out.lines().any(|l| l.trim().starts_with(p))) {
        Ok(out)
    } else {
        Err(out)
    }
}

pub fn pair_device(adb_path: &str, addr: &str, code: &str) -> Result<String, String> {
    let out = run_adb_stdout(adb_path, &["pair", addr, code])?;
    require_success(out, &["Successfully paired to"])
}

pub fn connect_device(adb_path: &str, addr: &str) -> Result<String, String> {
    let out = run_adb_stdout(adb_path, &["connect", addr])?;
    require_success(out, &["connected to", "already connected to"])
}

pub fn disconnect_device(adb_path: &str, addr: &str) -> Result<String, String> {
    run_adb_stdout(adb_path, &["disconnect", addr])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ip_route_skips_mobile_data_and_vpn() {
        let routes = "10.62.14.0/30 dev rmnet_data1 proto kernel scope link src 10.62.14.2\n\
                      10.8.0.0/24 dev tun0 proto kernel scope link src 10.8.0.2\n\
                      192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.42";
        assert_eq!(parse_ip_route(routes).as_deref(), Some("192.168.1.42"));
        assert_eq!(parse_ip_route(routes.lines().next().unwrap()), None);
        assert_eq!(parse_ip_route(""), None);
    }

    #[test]
    fn wm_size_prefers_override() {
        assert_eq!(parse_wm_size("Physical size: 1080x2400"), Some((1080, 2400)));
        assert_eq!(
            parse_wm_size("Physical size: 1440x3088\r\nOverride size: 1080x2316\r\n"),
            Some((1080, 2316))
        );
        assert_eq!(parse_wm_size("error: closed"), None);
    }

    #[test]
    fn size_limit_targets_the_short_side() {
        assert_eq!(long_side_limit(720, (1080, 2400)), 1600);
        assert_eq!(long_side_limit(1080, (1440, 3088)), 2316);
        assert_eq!(long_side_limit(720, (2560, 1600)), 1152);
        assert_eq!(long_side_limit(1080, (1080, 2400)), 0);
        assert_eq!(long_side_limit(0, (1080, 2400)), 0);
    }

    #[test]
    fn battery_level_and_charging_state() {
        let dump = "  AC powered: false\r\n  USB powered: true\r\n  level: 86\r\n  scale: 100";
        assert_eq!(parse_battery_section(dump), (Some(86), true));
        assert_eq!(parse_battery_section("  USB powered: false\n  level: 7"), (Some(7), false));
        assert_eq!(parse_battery_section(""), (None, false));
    }

    #[cfg(windows)]
    #[test]
    fn slow_process_is_killed_at_the_limit() {
        let started = Instant::now();
        let slow = output_with_timeout(
            hidden_command("ping").args(["-n", "20", "127.0.0.1"]),
            Duration::from_millis(300),
        );
        assert!(slow.is_err());
        assert!(started.elapsed() < Duration::from_secs(5));

        let fast = output_with_timeout(
            hidden_command("cmd").args(["/c", "echo ready"]),
            Duration::from_secs(10),
        );
        assert_eq!(fast.unwrap().stdout, b"ready\r\n");
    }

    #[test]
    fn refused_connection_is_an_error() {
        let ok = ["connected to", "already connected to"];
        assert!(require_success("connected to 192.168.1.42:5555".into(), &ok).is_ok());
        assert!(require_success("already connected to 192.168.1.42:5555".into(), &ok).is_ok());
        for out in [
            "cannot connect to 127.0.0.1:1: actively refused (10061)",
            "failed to connect to 192.168.1.42:5555",
            "failed to authenticate to 192.168.1.42:5555",
            "",
        ] {
            assert!(require_success(out.into(), &ok).is_err(), "{out}");
        }
    }
}