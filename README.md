<div align="center">

<img src="src/icon.png" width="108" height="108" alt="Island Logo" />

# Island

**Native Dynamic Island, Music Player, Desktop Widgets & Shell Suite for Windows 10 / 11**

[![Version](https://img.shields.io/badge/version-1.3.1-0a84ff?style=for-the-badge)](https://github.com/ThanhDuy-Dev2006/Island/releases/tag/v1.3.1)
[![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-0078d4?style=for-the-badge&logo=windows)](https://github.com/ThanhDuy-Dev2006/Island)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-ffc131?style=for-the-badge&logo=tauri&logoColor=111)](https://v2.tauri.app/)
[![Native Core](https://img.shields.io/badge/Rust%20%2B%20C%2B%2B-Win32%20%2F%20D3D11%20%2F%20WASAPI-dea584?style=for-the-badge&logo=rust&logoColor=111)](#architecture)
[![IPC](https://img.shields.io/badge/IPC%20Commands-126%20Native-10b981?style=for-the-badge)](#architecture)
[![License](https://img.shields.io/badge/License-GPL--3.0--only-6366f1?style=for-the-badge)](LICENSE)

<p>
  <strong>English</strong> &nbsp;·&nbsp; <a href="README.vi.md">Tiếng Việt</a>
</p>

<p>
  <a href="#download">Download</a> ·
  <a href="#whats-new-in-v131">What's New</a> ·
  <a href="#why-island">Why Island?</a> ·
  <a href="#feature-suite">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#getting-started">Build</a> ·
  <a href="#security--privacy">Security</a> ·
  <a href="#credits--references">Credits</a>
</p>

</div>

---

## Download

Ready to run **Island v1.3.1** on **Windows 10 / 11 (x64)** with zero setup? Download directly from **GitHub Releases**:

| Package | Direct 1-Click Download | Description |
| :--- | :--- | :--- |
| **Windows x64 Installer (Recommended)** | [**Island_1.3.1_x64-setup.exe**](https://github.com/ThanhDuy-Dev2006/Island/releases/latest/download/Island_1.3.1_x64-setup.exe) | NSIS installer with Start Menu integration, clean uninstall, automatic Windows startup support & native Taskbar Glass DLL |
| **Windows x64 Portable (Standalone)** | [**island.exe**](https://github.com/ThanhDuy-Dev2006/Island/releases/latest/download/island.exe) | Instant launch from any folder (stores configuration locally beside the executable or under `%APPDATA%\Island`) |

- Release notes & verified SHA-256 checksums: [GitHub Releases (`v1.3.1`)](https://github.com/ThanhDuy-Dev2006/Island/releases/tag/v1.3.1)

> [!NOTE]
> Open-source builds are not Authenticode-signed. If Microsoft Defender SmartScreen prompts on first launch, click **More info → Run anyway**.

---

## What's New in v1.3.1

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Sculpted SVG Island & Fluid Motion</strong><br/>
      Continuous S-curve notch SVG shell with luminous violet rim accents, <code>999px</code> floating pill mode, reversible frame-accurate morph controller (<code>340ms</code> open / <code>270ms</code> collapse / <code>150ms</code> hover), and pure monochrome SVG iconography (zero legacy emojis).
    </td>
    <td width="50%" valign="top">
      <strong>Redesigned Music &amp; 12-Page Editorial Shell</strong><br/>
      Charcoal/coral editorial aesthetic shared across <strong>Island Music</strong> (3-cover catalog hero collage, curated recommendation shelves with independent queues, 10-band EQ, 128 MB disk cache, source switcher) and all 12 Settings categories (<code>unified-ui.css</code> &amp; <code>settings-design.css</code>).
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Native Windows Taskbar Glass</strong><br/>
      Dedicated x64 native C++/WinRT helper DLL (<code>island-taskbar-tap.dll</code>) bringing 4 live styles (<code>Default</code>, <code>Tinted</code>, <code>Blur</code>, <code>Dark Glass</code>) to Windows 10 & Windows 11 (22621–26300) taskbars with multi-bridge XAML detection, Explorer crash-loop guards & exit restoration.
    </td>
    <td width="50%" valign="top">
      <strong>9 Widget Collections, Bulk Edit &amp; Live Lyrics</strong><br/>
      <strong>13 Desktop Presets</strong> in Settings (4 full wallpaper themes + <strong>9 widget-only collections / 50 components</strong> that preserve your current wallpaper), verified non-overlapping layouts across <code>1920×1080</code> / <code>1366×768</code> / <code>1280×720</code>, <strong>multi-select bulk S/M/L &amp; color editing</strong> with rollback, <code>HWND_BOTTOM</code> Z-order lock, and real-time widget lyrics relay.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Hardened Security & DPAPI Storage</strong><br/>
      Strict Content Security Policy (zero inline/dynamic code eval), explicit 11-window capability rules, per-caller IPC authorization, PKCE <code>S256</code> OAuth + Windows DPAPI encryption, atomic file writes with crash rollback, and 1-file JSON backup/restore.
    </td>
    <td width="50%" valign="top">
      <strong>System-Wide Efficiency</strong><br/>
      Shared multi-monitor video decoders, adaptive COM/WinEvent triggers (zero busy-wait loops), Game/Fullscreen auto-pause mode, WASAPI demand-gating, WebView2 low-memory targets, zero compiler warnings, and <code>&lt;50 ms</code> safe clean exit.
    </td>
  </tr>
</table>

---

## Why Island?

**Island** reimagines the Windows desktop into a cohesive, quiet, high-speed command environment crafted on **Tauri v2**, **Rust (Win32 / COM / WASAPI / WinRT / D3D11 / Media Foundation)**, a **C++/WinRT Taskbar integration DLL**, and a **zero-bundler WebView2 frontend**:

- **Truly Native Windows Telemetry & Hardware Control:** 512-sample WASAPI loopback 16-band FFT spectrum, per-app WASAPI audio session volume mixer, `IPolicyConfig` instant output device switching, multi-tier monitor brightness (WMI + DDC/CI + software gamma), WinRT Wi-Fi/Bluetooth radios, Windows Calendar agenda sync, and Windows Taskbar pin synchronization.
- **Complete Modular Desktop Shell:** Combines an expandable **Dynamic Island** (plus **Capsule Idle** compact telemetry pill) with a dedicated **Music Player**, **3-Tier Bento Quick Panel**, **5-Tab Quick Search**, **Deck**, **Rail**, **33 Desktop Widgets**, **App Grid**, **Window Overview (Virtual Desktops)**, **Scene Workspace**, and **4 Hot Corners**.
- **Built for Low Overhead & Zero Interference:** Event-driven Win32 hooks sleep during fullscreen games, hidden overlay WebViews release bitmaps and reclaim RAM automatically, empty shell regions enforce true `WS_EX_TRANSPARENT` click-through, and desktop widgets stay locked cleanly beneath application windows.

---

## Feature Suite

### 1. Dynamic Island & Adaptive Motion
- **11 Switchable Views & Quick Access:** Music & Synced Karaoke Lyrics, Today & Schedule, GPS Weather (13 animated sky presets), Dual Mini-Widgets, Pomodoro Focus Timer, Hydration Reminder, File Shelf & Clipboard History, Todo & Google Tasks, Prayer Times, Built-in Streaming Assistant, and a fast header shortcut into **Island Music**.
- **Sculpted SVG Shell & Capsule Idle:** Smooth S-curve top notch or `999px` floating pill, adjustable scale down to `55%` (`55%–150%`), multi-monitor notch instances (`notch_2..4`), configurable hover delay (`0ms` / `140ms` / `420ms`), 13 interactive SVG companions with 16 expressive moods, and 15 theme presets + 12 accents (`.islandtheme` import/export).
- **Live Hardware Telemetry & Privacy:** Real-time Camera/Microphone indicator dots (Windows ConsentStore), live browser/Steam/Microsoft Store download progress in Live Activity, USB/Bluetooth device connection popups, Game/Fullscreen auto-pause mode, and optional native volume OSD suppression.

### 2. Island Music (`music.html` + Native Engine)
- **Built-In Native Playback Engine:** Rust-powered audio pipeline with 128 MB intelligent disk cache (protecting the active track), gapless-style queue navigation (up to 200 tracks), playback history, and crisp artwork loading.
- **10-Band Equalizer:** Interactive multi-band EQ with curated presets (`Flat`, `Warm Bass`, `Clear Voice`, `Crisp Bright`) and automatic headroom safety.
- **Discovery, Search & Unified Libraries:** Genre-curated SoundCloud discovery chips (`Lofi & Chill`, `Indie Việt`, `Electronic`, `Piano`), instant track/URL search, local playlists (up to 30 playlists × 200 tracks), local favorites (up to 500 tracks), and seamless source filtering between local Island saves and remote SoundCloud likes.
- **Notch & Widget Source Routing:** Switch between controlling **Island Music** directly or **Other System Apps** (SMTC) right from the player footer or Dynamic Island.

### 3. Desktop Shell & Native Taskbar Glass

| Module | Highlights |
| :--- | :--- |
| **Native Taskbar Glass** | Opt-in native Windows 10 & Windows 11 (`22621–26300`) Taskbar styling via `island-taskbar-tap.dll`. Offers `Default`, `Tinted`, `Blur`, and `Dark Glass` modes with XAML brush styling, Acrylic composition blur, subtle top stroke, Explorer crash-loop safety, and instant restoration on disable or exit. |
| **Desktop Widgets (33 Types &amp; 9 Collections)** | Snap-to-16px-grid widgets spanning Clocks (Analog, Digital, 3D Flip Clock, World Time, Sun Cycle, Moon Phase), System Telemetry, Productivity (Calendar, Month Calendar, Countdown, Stopwatch, Safe Recursive Calculator, Clipboard, Quotes, Photo frame, Quick Folders), and **Frameless Theme Widgets** (64-bar dual spectrum, synced **Live Lyrics** relay, customizable Quick Launch Rail with browser selector) + **multi-select bulk S/M/L &amp; color editor** with atomic rollback. |
| **13 Desktop Choices &amp; Live Wallpapers** | Choose from **4 full themes** (**Rừng Xanh**, **Chiến Binh Saiya**, **Robot Tương Lai**, **Pastel Bloom**) or **9 widget-only collections** (50 components) that swap desktop widgets cleanly without altering your wallpaper. Supports user-chosen static wallpapers (`IDesktopWallpaper`) and hardware-accelerated D3D11/MF **video wallpapers** (`Fill`/`Fit`, fullscreen &amp; battery auto-pause, per-monitor rollback). |
| **Quick Panel** | `408×676` 3-tier Bento glass panel with 19 customizable tiles, live Wi-Fi scanner & connector, 1-click Bluetooth audio switcher, multi-tier brightness slider (WMI + DDC/CI + Gamma), master volume + output switcher (`IPolicyConfig`), and **Per-App WASAPI Volume Mixer**. |
| **Quick Search (`Ctrl+1..5`)** | Spotlight-style launcher across **Apps** (`FOLDERID_AppsFolder` + WIC icons), **Files & Recent**, **Inline CSP-Safe Calculator & System Actions**, **Rich Clipboard** (Text, `#RRGGBB` Swatches, `CF_DIB` Images, QR), and **Todo & Task Quick Finder**. |
| **Deck, Rail, Grid, Overview & Scene** | Floating bottom **Deck** synced with Windows Taskbar pins + hover window thumbnails + Downloads Stack + Recycle Bin; top **Rail** exposing active window menus & shortcuts; full-screen **App Grid**; **Window Overview** with Virtual Desktops; left-edge **Scene** workspace; and **4 Hot Corners**. |

### 4. Productivity, File Tools & Portability
- **LAN Wi-Fi QR File Transfer:** Ephemeral local HTTP server locked strictly to private RFC1918/loopback interfaces, protected by CSPRNG session tokens (`constant-time` comparison), explicit lifetime cap (15 min), and instant cancel/shutdown controls.
- **File Shelf & Screen Color Picker (`Alt+C`):** 50% image resize, lossless WIC JPG/PNG conversion, one-click `.zip` creation, and pixel-accurate `#RRGGBB` sampler synced to Clipboard.
- **Google Tasks & Windows Calendar:** `ApplicationModel.Appointments` 10-minute meeting countdown with instant Meet/Zoom/Teams join links; natural-language Todo reminders (`10m ...`, `tomorrow 08:00 ...`) with **PKCE `S256` OAuth 2.0** two-way Google Tasks sync & DPAPI token storage.
- **1-File JSON Backup & Restore:** Export and restore settings, widgets, pins, focus logs, notes, and schedules into a single schema-validated `.json` package (strictly excluding private OAuth tokens and secrets).

---

## Architecture

```mermaid
flowchart TB
  subgraph FE["Frontend Windows (WebView2 · Zero-Bundler Vanilla HTML/CSS/JS)"]
    Main["Dynamic Island (main, notch_2..4)"]
    MusicUI["Island Music (music)"]
    Overlay["Unified Overlay (quick_panel, quick_search, overlay_full)"]
    ShellUI["Desktop Shell (dock, rail, desktop_widgets_*, scene_strip)"]
    Settings["Settings Window (settings · 11 Categories + About)"]
  end

  subgraph Core["Native Core (Rust Backend · src-tauri/src)"]
    Lib["lib.rs (126 IPC Commands · Win32/COM Event Loop · DPAPI · PKCE · Telemetry)"]
    Audio["island_audio.rs (WASAPI 512-FFT · Per-App Mixer · IPolicyConfig)"]
    MusicCore["island_music.rs + motly (Audio Engine · 10-Band EQ · 128 MB Cache)"]
    Wall["island_wallpaper.rs + island_themes.rs (D3D11/MF Video · IDesktopWallpaper · Rollback)"]
    Glass["island_taskbar_glass.rs + tap.cpp DLL (Win10/11 XAML & Acrylic Taskbar)"]
    Sys["island_system.rs + island_search.rs + island_shell.rs (Radios · WIC · Virtual Desktops)"]
  end

  FE <-->|"Tauri v2 Strict-Capability IPC & Targeted Events"| Lib
  Lib --- Audio
  Lib --- MusicCore
  Lib --- Wall
  Lib --- Glass
  Lib --- Sys
```

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Space` | Toggle **Quick Search** (`Ctrl + 1..5` switches tabs, `Esc` closes) |
| `Ctrl + Alt + C` | Toggle **Quick Panel** |
| `Ctrl + Shift + Space` | Toggle **App Grid** |
| `Ctrl + ↑` | Toggle **Window Overview** & Virtual Desktops |
| `Alt + C` | Launch **Screen Color Picker** (`#RRGGBB`) |
| `Ctrl + Alt + N` | Quick-add Todo / natural-language reminder |
| `Alt + Space` / `Ctrl + Shift + A` | Open Island Assistant |
| `Alt + S` | Capture active foreground window image into Island |
| `Alt + \`` / `Alt + Shift + \`` | Cycle windows of the active app *(when Quick Window Shortcuts enabled)* |
| `Ctrl + Alt + H` / `M` / `Q` | Hide / Minimize / Quit active app *(when Quick Window Shortcuts enabled)* |

---

## Getting Started

### Prerequisites
- **OS:** Windows 10 (`19041+`) or Windows 11 (`x64`)
- **Runtime:** [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (pre-installed on Windows 11)
- **Toolchain (for building from source):**
  - [Node.js](https://nodejs.org/) v18+ (`@tauri-apps/cli`)
  - [Rust](https://www.rust-lang.org/tools/install) (Edition 2024) + Visual Studio Build Tools (C++ Desktop workload + Windows SDK `10.0.26100.0` for compiling `island-taskbar-tap.dll`)

### Development & Production Build

```powershell
git clone https://github.com/ThanhDuy-Dev2006/Island.git
cd Island
npm install
npm run tauri dev
```

To build the optimized Windows Release executable & NSIS Setup (clean public binary without local env injection):

```powershell
$env:ISLAND_SKIP_LOCAL_ENV = "1"
npm run tauri build
```

Compiled outputs:
- Standalone executable: `src-tauri/target/release/island.exe`
- Native Taskbar helper: `src-tauri/resources/island-taskbar-tap.dll`
- Windows x64 installer: `src-tauri/target/release/bundle/nsis/Island_1.3.1_x64-setup.exe`

---

## Google Tasks OAuth 2.0 Setup

Public source & release binaries ship **without hardcoded OAuth secrets**. Enable two-way Google Tasks sync in either way:

1. **Runtime Import (Recommended):**
   - Create an **OAuth 2.0 Client ID (Desktop App)** in [Google Cloud Console](https://console.cloud.google.com/) with scopes `https://www.googleapis.com/auth/tasks` and `https://www.googleapis.com/auth/userinfo.email`.
   - Open **Island Settings → Productivity & Health → Google Tasks → Import `client_secret.json`** (or paste Client ID & Secret), then sign in.
2. **Compile-Time Injection (Custom Maintainer Builds):**
   - Set `$env:ISLAND_GOOGLE_CLIENT_ID` and `$env:ISLAND_GOOGLE_CLIENT_SECRET` (or place them in gitignored `.env.local`) before `npm run tauri build`.

---

## Security & Privacy

- **Strict Content Security Policy & Zero Dynamic Code Eval:** Enforced in `tauri.conf.json` (`script-src 'self'; object-src 'none'; frame-ancestors 'none'`) with a custom recursive math parser replacing all dynamic eval calls.
- **Explicit Window Capabilities & Caller Validation:** `capabilities/default.json` authorizes only the 11 named Island window labels (never `*`), and backend IPC handlers verify caller labels for sensitive file, explorer, screenshot, and overlay commands.
- **DPAPI Token Protection & PKCE `S256`:** Google Tasks & Music session credentials (`google_tasks.txt`, `music_account.dat`) are protected using Windows DPAPI (`CryptProtectData`), isolated from generic data IPC and backups, and authenticated using CSPRNG PKCE `S256` verification.
- **SoundCloud Third-Party Intermediary Notice:** When signing in to remote SoundCloud features in **Island Music**, authentication and authenticated API calls pass through `motlysuana.org`, a third-party intermediary service not operated or audited by Island; local favorites, playlists, queue history, and public playback require no account login.
- **Atomic File Writes & Exit Safety Recovery:** Data saves use `MoveFileExW` atomic replacement with rollback journaling; unexpected exits, Explorer restarts, fullscreen exits, and shutdowns restore Taskbar state, Taskbar Glass brushes, display gamma, and parked windows cleanly.

---

## Project Structure

```text
Island/
├── package.json                      # Tauri v2 CLI runner (v1.3.1, zero frontend bundler)
├── LICENSE                           # GNU General Public License v3.0 only
├── THIRD_PARTY_NOTICES_MOTLY.md      # Attribution & GPL-3.0 notices for the Music engine
├── THIRD_PARTY_NOTICES_TASKBAR.md    # Attribution & GPL-3.0 notices for Taskbar Glass
├── README.md                         # Documentation (English)
├── README.vi.md                      # Documentation (Tiếng Việt)
├── scripts/                          # Automated IPC, security, lock-safety & UI verification suites
├── src/                              # WebView2 Vanilla HTML / CSS / JS frontend
│   ├── theme-tokens.css              # Design tokens, dark/light themes, accents & springs
│   ├── unified-ui.css / ui-preferences.js # Shared shell styling & appearance sync cache
│   ├── index.html / styles.css / main.js        # Dynamic Island, SVG shell, Capsule, lyrics relay
│   ├── music.html / music.css / music.js        # Island Music editorial player, shelves & EQ UI
│   ├── overlay.html / overlay.css / overlay.js  # Quick Panel, Quick Search, App Grid, Overview
│   ├── dock.html / dock.css / dock.js           # Floating Deck & Windows Taskbar pin sync
│   ├── rail.html / rail.css / rail.js           # Top edge Rail & active app context menus
│   ├── widgets.html / widgets.css / widgets.js  # 33 Desktop Widgets, Themes & Scene Workspace
│   ├── widget-collections.js / widget-collections.css # 9 curated widget-only collections (50 components)
│   ├── widget-bulk.js / widget-bulk.css         # Multi-select bulk size/color widget editor
│   ├── settings.html / settings.css / settings-design.css / settings.js # 12-page Settings shell
│   ├── themes/                       # 4 bundled widget & wallpaper theme manifests + previews
│   ├── fonts/ & assets/              # Bundled fonts, volumetric mist & collection previews
│   └── pet-*.svg / *.png             # Interactive SVG companions & app icons
└── src-tauri/                        # Native Rust & C++/WinRT backend
    ├── Cargo.toml / build.rs         # Dependencies, env loader & native Taskbar TAP DLL build
    ├── tauri.conf.json / hooks.nsh   # Window defaults, strict CSP & NSIS setup hooks
    ├── capabilities/default.json     # Explicit 11-window capability allowlist
    ├── native/taskbar_glass/         # Native x64 C++/WinRT Taskbar integration (tap.cpp)
    └── src/
        ├── lib.rs                    # 126 IPC commands, event-driven Win32/COM core, OAuth, DPAPI
        ├── island_audio.rs           # WASAPI 512-FFT loopback, per-app mixer & output switcher
        ├── island_music.rs & motly/  # Native music player adapter, 10-band EQ & disk cache
        ├── island_wallpaper.rs       # Shared D3D11/Media Foundation video & IDesktopWallpaper
        ├── island_themes.rs          # Theme schemas, monitor layouts & rollback transactions
        ├── island_taskbar_glass.rs   # Windows 10/11 Taskbar Glass lifecycle controller
        ├── island_system.rs          # Radios, Wi-Fi/BT, WMI/DDC/Gamma, Calendar, Updater
        ├── island_search.rs          # Apps/Files indexer, WIC PNG icons, Clipboard & Taskbar pins
        └── island_shell.rs           # PrintWindow thumbnails, Virtual Desktops, Menus & Scene
```

---

## Verification

```powershell
node --check src\main.js src\settings.js src\music.js src\overlay.js src\dock.js src\rail.js src\widgets.js src\ui-preferences.js src\widget-collections.js src\widget-bulk.js
node scripts\verify_island_integration.cjs
node scripts\verify_security_regressions.cjs
node scripts\verify_ui_lock_safety.cjs
node scripts\verify_widget_persistence.cjs
node scripts\verify_notch_bounds_retry.cjs
node scripts\verify_widget_lyrics.cjs

cargo check --manifest-path src-tauri\Cargo.toml --tests
cargo test --manifest-path src-tauri\Cargo.toml --lib
```

---

## Credits & References

- **Music Engine Reference:** Adapted with gratitude from **[MotlySCL](https://github.com/motly-suana/MotlySCL)** by **Motlysuana** — https://github.com/motly-suana/MotlySCL (`GPL-3.0`, see [THIRD_PARTY_NOTICES_MOTLY.md](THIRD_PARTY_NOTICES_MOTLY.md) & [src/music-licenses.txt](src/music-licenses.txt)).
- **Taskbar Glass Notices:** Architecture compliance and corresponding source details documented in [THIRD_PARTY_NOTICES_TASKBAR.md](THIRD_PARTY_NOTICES_TASKBAR.md).
- **License:** Distributed under **GNU General Public License v3.0 only (`GPL-3.0-only`)** — see [LICENSE](LICENSE).
- **Maintainer:** [ThanhDuy-Dev2006](https://github.com/ThanhDuy-Dev2006) · [Issues](https://github.com/ThanhDuy-Dev2006/Island/issues)
