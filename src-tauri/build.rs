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

fn main() {
    load_local_env_creds();
    tauri_build::build()
}
