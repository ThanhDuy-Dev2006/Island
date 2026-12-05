param(
  [ValidateSet("before", "after")]
  [string]$Label = "before",
  [string]$ExePath = "",
  [string]$OutDir = "",
  [int]$CdpPort = 9224,
  [ValidateSet("all", "idle", "motion", "music", "video")]
  [string]$OnlyScenario = "all",
  [switch]$IncludeMusicPauseLong
)

$ErrorActionPreference = "Stop"
$repoDir = Split-Path $PSScriptRoot -Parent
$relDir = Join-Path $repoDir "src-tauri\target\release"
if (-not $OutDir) { $OutDir = Join-Path ([IO.Path]::GetTempPath()) "island-verify\benchmark" }
if (-not $ExePath) {
  if ($Label -eq "before") {
    $ExePath = Join-Path $relDir "island-before-t046.exe"
  } else {
    $ExePath = Join-Path $relDir "island.exe"
  }
}
$ExePath = (Resolve-Path -LiteralPath $ExePath).Path
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$measureScript = Join-Path $PSScriptRoot "measure_island_metrics.ps1"
$motionScript = Join-Path $PSScriptRoot "verify_island_motion.py"
$silentMp3 = $env:ISLAND_TEST_MP3

function Stop-SandboxTree([int]$RootPid, [string]$ExpectedExe) {
  try {
    $owner = Get-CimInstance Win32_Process -Filter "ProcessId=$RootPid" -ErrorAction SilentlyContinue
    if ($owner -and $owner.ExecutablePath -eq $ExpectedExe) {
      $all = @(Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId)
      $owned = [Collections.Generic.HashSet[int]]::new()
      [void]$owned.Add($RootPid)
      do {
        $added = $false
        foreach ($e in $all) {
          if ($owned.Contains([int]$e.ParentProcessId) -and $owned.Add([int]$e.ProcessId)) { $added = $true }
        }
      } while ($added)
      Stop-Process -Id @($owned) -Force -ErrorAction SilentlyContinue
    }
  } catch {}
}

function New-DisposableSandbox([string]$Tag) {
  $sb = Join-Path $tempRoot ("Island-T046-" + $Tag + "-" + [guid]::NewGuid().ToString("N"))
  [void](New-Item -ItemType Directory -Path $sb -Force)
  Copy-Item -LiteralPath $ExePath -Destination (Join-Path $sb "island.exe")
  return $sb
}

function Remove-DisposableSandbox([string]$Sb) {
  $resolved = [IO.Path]::GetFullPath($Sb)
  if ((Split-Path $resolved -Parent).TrimEnd('\') -eq $tempRoot.TrimEnd('\') -and
      (Split-Path $resolved -Leaf) -match '^Island-T046-') {
    if (Test-Path -LiteralPath $resolved) {
      Remove-Item -LiteralPath $resolved -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
}

$prevArgs = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
try {
  # ------------------------------------------------------------------
  # 1. Idle scenario (widgets off, dock/rail off, settled)
  # ------------------------------------------------------------------
  if ($OnlyScenario -eq "all" -or $OnlyScenario -eq "idle") {
  $sb = New-DisposableSandbox "idle"
  $proc = $null
  try {
    [IO.File]::WriteAllText((Join-Path $sb "settings.txt"),
      '{"enableDeck":false,"enableRail":false,"enableWidgets":false,"globalHotkeys":false,"autostart":false,"hideFullscreen":true,"audioVisualizer":true}',
      [Text.UTF8Encoding]::new($false))
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $prevArgs
    $sbExe = Join-Path $sb "island.exe"
    $proc = Start-Process -FilePath $sbExe -WorkingDirectory $sb -PassThru
    & $measureScript -RootPid $proc.Id -Scenario "${Label}_idle" -SettleSeconds 10 -Samples 5 -IntervalSeconds 3 -OutputJson (Join-Path $OutDir "${Label}-idle.json") | Out-Null
  } finally {
    if ($proc) { Stop-SandboxTree -RootPid $proc.Id -ExpectedExe (Join-Path $sb "island.exe") }
    Start-Sleep -Milliseconds 500
    Remove-DisposableSandbox $sb
  }
  }

  # ------------------------------------------------------------------
  # 2. Open / Collapse / Reversal / Page-switch burst (live CDP + metrics)
  # ------------------------------------------------------------------
  if ($OnlyScenario -eq "all" -or $OnlyScenario -eq "motion") {
  $sb = New-DisposableSandbox "motion"
  $proc = $null
  try {
    [IO.File]::WriteAllText((Join-Path $sb "settings.txt"),
      '{"enableDeck":false,"enableRail":false,"enableWidgets":false,"globalHotkeys":false,"autostart":false,"openMode":"hover","hoverOpenSensitivity":"quick","glass":true,"reduceEffects":false,"fastAnim":false,"todayPage":true,"weatherPage":true,"widgetsPage":true,"pomoPage":true,"waterPage":true,"shelfPage":true,"todoPage":true,"aiPage":true}',
      [Text.UTF8Encoding]::new($false))
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$CdpPort --remote-debugging-address=127.0.0.1 --no-first-run"
    $sbExe = Join-Path $sb "island.exe"
    $proc = Start-Process -FilePath $sbExe -WorkingDirectory $sb -PassThru
    Start-Sleep -Seconds 6

    $motionJob = Start-Job -ScriptBlock {
      param($PyScript, $Port, $OutJson)
      & python $PyScript --cdp-port $Port --cycles 8 --output-json $OutJson
    } -ArgumentList $motionScript, $CdpPort, (Join-Path $OutDir "${Label}-motion-cdp.json")

    & $measureScript -RootPid $proc.Id -Scenario "${Label}_open_collapse_burst" -SettleSeconds 1 -Samples 5 -IntervalSeconds 2 -OutputJson (Join-Path $OutDir "${Label}-open-collapse.json") | Out-Null
    Wait-Job $motionJob -Timeout 60 | Out-Null
    Receive-Job $motionJob | Out-Null
    Remove-Job $motionJob -Force -ErrorAction SilentlyContinue
  } finally {
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $prevArgs
    if ($proc) { Stop-SandboxTree -RootPid $proc.Id -ExpectedExe (Join-Path $sb "island.exe") }
    Start-Sleep -Milliseconds 500
    Remove-DisposableSandbox $sb
  }
  }

  # ------------------------------------------------------------------
  # 3 & 4. Music playback (cached track 77, volume=0, repeat=true) & paused idle
  # ------------------------------------------------------------------
  if (($OnlyScenario -eq "all" -or $OnlyScenario -eq "music") -and (Test-Path -LiteralPath $silentMp3)) {
    $sb = New-DisposableSandbox "music"
    $proc = $null
    try {
      [IO.File]::WriteAllText((Join-Path $sb "settings.txt"),
        '{"enableDeck":false,"enableRail":false,"enableWidgets":false,"globalHotkeys":false,"autostart":false}',
        [Text.UTF8Encoding]::new($false))
      $cacheDir = Join-Path $sb "music_cache"
      [void](New-Item -ItemType Directory -Path $cacheDir -Force)
      Copy-Item -LiteralPath $silentMp3 -Destination (Join-Path $cacheDir "track_77.audio")
      $libJson = '{"favorites":[{"id":77,"urn":"soundcloud:tracks:77","title":"Benchmark Track","artist":"Island Test","duration_ms":8000,"artwork_url":null,"permalink_url":"https://soundcloud.com/test/track","track_authorization":null,"is_go_plus":false,"liked":false}],"recent":[],"playlists":[],"eq_enabled":false,"eq_gains":[0,0,0,0,0,0,0,0,0,0]}'
      [IO.File]::WriteAllText((Join-Path $sb "music_library.json"), $libJson, [Text.UTF8Encoding]::new($false))

      $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$CdpPort --remote-debugging-address=127.0.0.1 --no-first-run"
      $sbExe = Join-Path $sb "island.exe"
      $proc = Start-Process -FilePath $sbExe -WorkingDirectory $sb -PassThru

      $driverPy = @'
import json, sys, time
from playwright.sync_api import sync_playwright
port, action = int(sys.argv[1]), sys.argv[2]
with sync_playwright() as pw:
    b = None
    for _ in range(30):
        try:
            b = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{port}", timeout=1000)
            break
        except Exception:
            time.sleep(0.4)
    assert b is not None
    ctx = b.contexts[0]
    p = next(pg for pg in ctx.pages if pg.url.startswith("http") and "widgets" not in pg.url and "settings" not in pg.url and "music" not in pg.url)
    p.wait_for_function("() => !!window.__TAURI__?.core?.invoke")
    m = next((pg for pg in ctx.pages if "music.html" in pg.url), None)
    if m is None:
        p.evaluate("async () => await window.__TAURI__.core.invoke('open_music_window')")
        deadline = time.monotonic() + 25
        while m is None and time.monotonic() < deadline:
            m = next((pg for pg in ctx.pages if "music.html" in pg.url), None)
            if m is None:
                p.wait_for_timeout(250)
    assert m is not None, "music window did not open"
    m.wait_for_function("() => !!window.__TAURI__?.core?.invoke")
    if action == "start":
        res = m.evaluate("""async () => {
            await window.__TAURI__.core.invoke("music_action", { action: "volume", value: 0 });
            await window.__TAURI__.core.invoke("music_action", { action: "repeat" });
            await window.__TAURI__.core.invoke("music_action", { action: "play", trackId: 77, ids: [77] });
            for (let i = 0; i < 25; i++) {
                const st = await window.__TAURI__.core.invoke("music_state", { full: false });
                if (st && st.playing && st.position > 0.2) return st;
                await new Promise(r => setTimeout(r, 200));
            }
            return await window.__TAURI__.core.invoke("music_state", { full: false });
        }""")
        print("MUSIC_START:", json.dumps(res))
        assert res and res.get("playing"), f"Track did not start playing: {res}"
    elif action == "pause":
        res = m.evaluate("""async () => {
            await window.__TAURI__.core.invoke("music_action", { action: "play_pause" });
            await new Promise(r => setTimeout(r, 300));
            return await window.__TAURI__.core.invoke("music_state", { full: false });
        }""")
        print("MUSIC_PAUSE:", json.dumps(res))
        assert res and (not res.get("playing")), f"Track did not pause: {res}"
'@
      $tmpPy = Join-Path $sb "drive_music.py"
      [IO.File]::WriteAllText($tmpPy, $driverPy, [Text.UTF8Encoding]::new($false))
      Start-Sleep -Seconds 5
      & python $tmpPy $CdpPort start
      & $measureScript -RootPid $proc.Id -Scenario "${Label}_music_playback" -SettleSeconds 3 -Samples 4 -IntervalSeconds 3 -OutputJson (Join-Path $OutDir "${Label}-music-playing.json") | Out-Null

      & python $tmpPy $CdpPort pause
      $pauseWait = if ($IncludeMusicPauseLong) { 24 } else { 24 }
      & $measureScript -RootPid $proc.Id -Scenario "${Label}_music_paused_idle" -SettleSeconds $pauseWait -Samples 4 -IntervalSeconds 3 -OutputJson (Join-Path $OutDir "${Label}-music-paused.json") | Out-Null
    } finally {
      $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $prevArgs
      if ($proc) { Stop-SandboxTree -RootPid $proc.Id -ExpectedExe (Join-Path $sb "island.exe") }
      Start-Sleep -Milliseconds 500
      Remove-DisposableSandbox $sb
    }
  }

  # ------------------------------------------------------------------
  # 5 & 6. Dual 1080p video + 12 widgets, then Fullscreen cover window
  # ------------------------------------------------------------------
  if ($OnlyScenario -eq "all" -or $OnlyScenario -eq "video") {
  $sb = New-DisposableSandbox "video"
  $proc = $null
  $fsProc = $null
  try {
    foreach ($cfg in @("settings.txt", "desktop_widgets.txt", "theme_state.json", "theme_media.json")) {
      $srcCfg = Join-Path $relDir $cfg
      if (Test-Path -LiteralPath $srcCfg) {
        Copy-Item -LiteralPath $srcCfg -Destination (Join-Path $sb $cfg)
      }
    }
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $prevArgs
    $sbExe = Join-Path $sb "island.exe"
    $proc = Start-Process -FilePath $sbExe -WorkingDirectory $sb -PassThru
    & $measureScript -RootPid $proc.Id -Scenario "${Label}_dual_video_1080p" -SettleSeconds 18 -Samples 5 -IntervalSeconds 3 -OutputJson (Join-Path $OutDir "${Label}-dual-video.json") | Out-Null

    # Spawn temporary borderless fullscreen window covering virtual screen
    $sentinel = Join-Path $sb "stop_fs.flag"
    $fsScript = @"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
`$vs = [System.Windows.Forms.SystemInformation]::VirtualScreen
`$f = New-Object System.Windows.Forms.Form
`$f.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
`$f.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
`$f.Location = New-Object System.Drawing.Point(`$vs.X, `$vs.Y)
`$f.Size = New-Object System.Drawing.Size(`$vs.Width, `$vs.Height)
`$f.BackColor = [System.Drawing.Color]::Black
`$f.TopMost = `$true
`$f.ShowInTaskbar = `$true
`$f.Add_Shown({ `$f.Activate(); `$f.TopMost = `$true })
`$t = New-Object System.Windows.Forms.Timer
`$t.Interval = 250
`$t.Add_Tick({
  if (Test-Path -LiteralPath '$sentinel') { `$f.Close() }
})
`$t.Start()
[System.Windows.Forms.Application]::Run(`$f)
"@
    $fsPs1 = Join-Path $sb "fs_cover.ps1"
    [IO.File]::WriteAllText($fsPs1, $fsScript, [Text.UTF8Encoding]::new($false))
    $fsProc = Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", $fsPs1) -PassThru
    & $measureScript -RootPid $proc.Id -Scenario "${Label}_fullscreen_game" -SettleSeconds 6 -Samples 4 -IntervalSeconds 3 -OutputJson (Join-Path $OutDir "${Label}-fullscreen.json") | Out-Null
    [IO.File]::WriteAllText($sentinel, "stop")
    Start-Sleep -Milliseconds 600
  } finally {
    if ($fsProc -and -not $fsProc.HasExited) { Stop-Process -Id $fsProc.Id -Force -ErrorAction SilentlyContinue }
    if ($proc) { Stop-SandboxTree -RootPid $proc.Id -ExpectedExe (Join-Path $sb "island.exe") }
    Start-Sleep -Milliseconds 500
    Remove-DisposableSandbox $sb
  }
  }
} finally {
  $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $prevArgs
}

Write-Output "BENCHMARK_DONE: $Label -> $OutDir"
