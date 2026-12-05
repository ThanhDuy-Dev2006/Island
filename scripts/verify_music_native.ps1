param(
  [string]$ExePath = "",
  [string]$OutputDir = "",
  [int]$Port = 9223,
  [switch]$UseExistingAccount
)
$ErrorActionPreference = 'Stop'
$repoDir = Split-Path $PSScriptRoot -Parent
if (-not $ExePath) { $ExePath = Join-Path $repoDir 'src-tauri\target\release\island.exe' }
if (-not $OutputDir) { $OutputDir = Join-Path ([IO.Path]::GetTempPath()) 'island-verify\music-native' }
$ExePath = (Resolve-Path -LiteralPath $ExePath).Path
if (Get-CimInstance Win32_Process -Filter "Name='island.exe'") { throw 'Close Island before running this isolated native check.' }
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { throw 'The requested local debug port is already in use.' }
$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$sandbox = Join-Path $tempRoot ('Island-T045-' + [guid]::NewGuid().ToString('N'))
$ownedProcess = $null
$previousArgs = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
try {
  [void](New-Item -ItemType Directory -Path $sandbox)
  Copy-Item -LiteralPath $ExePath -Destination (Join-Path $sandbox 'island.exe')
  if ($UseExistingAccount) {
    # Opaque DPAPI ciphertext stays on this machine and is removed in finally.
    foreach ($name in @('music_account.dat','music_library.json')) {
      $source = Join-Path (Split-Path $ExePath -Parent) $name
      if (Test-Path -LiteralPath $source) { Copy-Item -LiteralPath $source -Destination (Join-Path $sandbox $name) }
    }
  }
  [IO.File]::WriteAllText((Join-Path $sandbox 'settings.txt'),
    '{"enableDeck":false,"enableRail":false,"enableWidgets":false,"globalHotkeys":false}', [Text.UTF8Encoding]::new($false))
  $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$Port --remote-debugging-address=127.0.0.1 --no-first-run"
  $ownedProcess = Start-Process -FilePath (Join-Path $sandbox 'island.exe') -WorkingDirectory $sandbox -WindowStyle Hidden -PassThru
  & python (Join-Path $PSScriptRoot 'verify_music_native.py') --port $Port --output-dir $OutputDir
  if ($LASTEXITCODE -ne 0) { throw 'Native music UI verification failed.' }
} finally {
  $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $previousArgs
  if ($ownedProcess) {
    $owner = Get-CimInstance Win32_Process -Filter "ProcessId=$($ownedProcess.Id)"
    if ($owner -and $owner.ExecutablePath -eq (Join-Path $sandbox 'island.exe')) {
      $all = @(Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId)
      $owned = [Collections.Generic.HashSet[int]]::new()
      [void]$owned.Add($ownedProcess.Id)
      do {
        $added = $false
        foreach ($entry in $all) {
          if ($owned.Contains([int]$entry.ParentProcessId) -and $owned.Add([int]$entry.ProcessId)) { $added = $true }
        }
      } while ($added)
      Stop-Process -Id @($owned) -Force -ErrorAction SilentlyContinue
    }
  }
  $resolvedSandbox = [IO.Path]::GetFullPath($sandbox)
  if ((Split-Path $resolvedSandbox -Parent).TrimEnd('\') -eq $tempRoot.TrimEnd('\') -and
      (Split-Path $resolvedSandbox -Leaf) -match '^Island-T045-[0-9a-f]{32}$') {
    if (Test-Path -LiteralPath $resolvedSandbox) { Remove-Item -LiteralPath $resolvedSandbox -Recurse -Force }
  } else { throw 'Refusing cleanup outside the disposable test directory.' }
}
