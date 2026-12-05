use std::path::PathBuf;

fn load_local_env_creds() {
    println!("cargo:rerun-if-env-changed=ISLAND_GOOGLE_CLIENT_ID");
    println!("cargo:rerun-if-env-changed=ISLAND_GOOGLE_CLIENT_SECRET");
    println!("cargo:rerun-if-env-changed=ISLAND_SKIP_LOCAL_ENV");

    let manifest_dir = std::env::var("CARGO_MANIFEST_DIR").unwrap_or_default();
    let root = PathBuf::from(&manifest_dir)
        .parent()
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| PathBuf::from(&manifest_dir));

    let mut cid = std::env::var("ISLAND_GOOGLE_CLIENT_ID")
        .ok()
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    let mut csec = std::env::var("ISLAND_GOOGLE_CLIENT_SECRET")
        .ok()
        .map(|s| s.trim().to_string())
        .unwrap_or_default();

    let skip_local_env = std::env::var("ISLAND_SKIP_LOCAL_ENV").as_deref() == Ok("1");
    if !skip_local_env {
        for name in [".env.local", ".env"] {
            let p = root.join(name);
            println!("cargo:rerun-if-changed={}", p.display());
            if !cid.is_empty() && !csec.is_empty() {
                continue;
            }
            if let Ok(raw) = std::fs::read_to_string(&p) {
                for line in raw.lines() {
                    let trimmed = line.trim();
                    if trimmed.is_empty() || trimmed.starts_with('#') {
                        continue;
                    }
                    if let Some((k, v)) = trimmed.split_once('=') {
                        let key = k.trim();
                        let val = v.trim().trim_matches('"').trim_matches('\'').trim();
                        if key == "ISLAND_GOOGLE_CLIENT_ID" && cid.is_empty() && !val.is_empty() {
                            cid = val.to_string();
                        } else if key == "ISLAND_GOOGLE_CLIENT_SECRET" && csec.is_empty() && !val.is_empty() {
                            csec = val.to_string();
                        }
                    }
                }
            }
        }
    }

    if !cid.is_empty() {
        println!("cargo:rustc-env=ISLAND_GOOGLE_CLIENT_ID={}", cid);
    }
    if !csec.is_empty() {
        println!("cargo:rustc-env=ISLAND_GOOGLE_CLIENT_SECRET={}", csec);
    }
}

fn build_taskbar_tap_dll() {
    let manifest_dir = PathBuf::from(
        std::env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR is not set"),
    );
    let native_dir = manifest_dir.join("native").join("taskbar_glass");
    let tap_cpp = native_dir.join("tap.cpp");
    let tap_def = native_dir.join("tap.def");
    let build_ps1 = native_dir.join("build.ps1");
    let out_dir = manifest_dir.join("resources");
    let out_dll = out_dir.join("island-taskbar-tap.dll");

    println!("cargo:rerun-if-changed=native/taskbar_glass/tap.cpp");
    println!("cargo:rerun-if-changed=native/taskbar_glass/tap.def");
    println!("cargo:rerun-if-changed=native/taskbar_glass/build.ps1");
    println!("cargo:rerun-if-changed=resources/island-taskbar-tap.dll");

    let needs_build = match std::fs::metadata(&out_dll).and_then(|m| m.modified()) {
        Ok(dll_mtime)
            if std::fs::metadata(&out_dll)
                .map(|m| m.len() >= 1024)
                .unwrap_or(false) =>
        {
            [&tap_cpp, &tap_def, &build_ps1].iter().any(|input| {
                std::fs::metadata(input)
                    .and_then(|m| m.modified())
                    .map(|in_mtime| in_mtime > dll_mtime)
                    .unwrap_or(true)
            })
        }
        _ => true,
    };

    if needs_build {
        let output = std::process::Command::new("powershell")
            .arg("-NoProfile")
            .arg("-ExecutionPolicy")
            .arg("Bypass")
            .arg("-File")
            .arg(&build_ps1)
            .arg("-OutDir")
            .arg(&out_dir)
            .output()
            .unwrap_or_else(|e| panic!("Failed to launch powershell for Taskbar TAP build: {e}"));

        if !output.status.success() {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let stderr = String::from_utf8_lossy(&output.stderr);
            panic!(
                "Taskbar TAP native build failed ({}):\nstdout:\n{}\nstderr:\n{}",
                output.status, stdout, stderr
            );
        }
    }

    if !out_dll.is_file() {
        panic!(
            "Expected Taskbar TAP DLL was not produced at {}",
            out_dll.display()
        );
    }
}

fn main() {
    load_local_env_creds();
    build_taskbar_tap_dll();
    tauri_build::build()
}
