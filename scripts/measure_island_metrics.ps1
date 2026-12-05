param(
  [string]$ExePath = "",
  [string]$WorkDir = "",
  [int]$RootPid = 0,
  [string]$Scenario = "custom",
  [int]$SettleSeconds = 6,
  [int]$Samples = 4,
  [int]$IntervalSeconds = 4,
  [string]$OutputJson = "",
  [switch]$StopLaunchedOnExit
)

$ErrorActionPreference = "Stop"

function Get-TreePids([int]$rootPid) {
  $all = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CommandLine -ErrorAction SilentlyContinue
  if (-not $all) { return @() }
  $byParent = @{}
  $byPid = @{}
  foreach ($p in $all) {
    $pidInt = [int]$p.ProcessId
    $ppidInt = [int]$p.ParentProcessId
    $byPid[$pidInt] = $p
    if (-not $byParent.ContainsKey($ppidInt)) {
      $byParent[$ppidInt] = New-Object System.Collections.Generic.List[int]
    }
    $byParent[$ppidInt].Add($pidInt)
  }
  if (-not $byPid.ContainsKey($rootPid)) { return @() }
  $visited = New-Object System.Collections.Generic.HashSet[int]
  $queue = New-Object System.Collections.Generic.Queue[int]
  [void]$visited.Add($rootPid)
  $queue.Enqueue($rootPid)
  $result = New-Object System.Collections.Generic.List[object]
  while ($queue.Count -gt 0) {
    $cur = $queue.Dequeue()
    if ($byPid.ContainsKey($cur)) { $result.Add($byPid[$cur]) }
    if ($byParent.ContainsKey($cur)) {
      foreach ($child in $byParent[$cur]) {
        if ($visited.Add($child)) { $queue.Enqueue($child) }
      }
    }
  }
  return ,$result.ToArray()
}

function Get-PrivateWorkingSetMap {
  $map = @{}
  try {
    $c = Get-Counter -Counter @("\Process(*)\ID Process", "\Process(*)\Working Set - Private") -ErrorAction Stop
    $idByInst = @{}
    $pwsByInst = @{}
    foreach ($s in $c.CounterSamples) {
      # Path looks like \\HOST\process(name#idx)\id process
      $instPath = ($s.Path -replace '\\[^\\]+$', '')
      if ($s.Path -like '*\id process') {
        $idByInst[$instPath] = [int]$s.CookedValue
      } elseif ($s.Path -like '*\working set - private') {
        $pwsByInst[$instPath] = [double]$s.CookedValue
      }
    }
    foreach ($k in $idByInst.Keys) {
      if ($pwsByInst.ContainsKey($k)) {
        $map[$idByInst[$k]] = $pwsByInst[$k]
      }
    }
  } catch {}
  return $map
}

function Get-GpuMetrics([int[]]$pids) {
  $res = [ordered]@{
    available = $false
    dedicated_mb = 0.0
    shared_mb = 0.0
    engine_util_pct = [ordered]@{}
    error = $null
  }
  if (-not $pids -or $pids.Count -eq 0) { return $res }
  $pidSet = New-Object System.Collections.Generic.HashSet[int]
  foreach ($id in $pids) { [void]$pidSet.Add($id) }

  try {
    $memC = Get-Counter -Counter @("\GPU Process Memory(*)\Dedicated Usage", "\GPU Process Memory(*)\Shared Usage") -ErrorAction Stop
    $res.available = $true
    $ded = 0.0
    $shr = 0.0
    foreach ($s in $memC.CounterSamples) {
      if ($s.InstanceName -match 'pid_(\d+)_') {
        $mpid = [int]$Matches[1]
        if ($pidSet.Contains($mpid)) {
          if ($s.Path -like '*\dedicated usage') { $ded += [double]$s.CookedValue }
          elseif ($s.Path -like '*\shared usage') { $shr += [double]$s.CookedValue }
        }
      }
    }
    $res.dedicated_mb = [Math]::Round($ded / 1MB, 2)
    $res.shared_mb = [Math]::Round($shr / 1MB, 2)
  } catch {
    $res.error = $_.Exception.Message
  }

  try {
    $engC = Get-Counter -Counter "\GPU Engine(*)\Utilization Percentage" -ErrorAction Stop
    $res.available = $true
    $engines = @{}
    foreach ($s in $engC.CounterSamples) {
      if ($s.InstanceName -match 'pid_(\d+)_.*engtype_([^_]+)$') {
        $mpid = [int]$Matches[1]
        $etype = $Matches[2]
        if ($pidSet.Contains($mpid)) {
          if (-not $engines.ContainsKey($etype)) { $engines[$etype] = 0.0 }
          $engines[$etype] += [double]$s.CookedValue
        }
      }
    }
    foreach ($ek in ($engines.Keys | Sort-Object)) {
      $res.engine_util_pct[$ek] = [Math]::Round($engines[$ek], 2)
    }
  } catch {
    if (-not $res.error) { $res.error = $_.Exception.Message }
  }
  return $res
}

$launchedProc = $null
$targetPid = $RootPid
try {
  if ($targetPid -le 0) {
    if (-not $ExePath -or -not (Test-Path $ExePath)) {
      throw "Provide either -RootPid or a valid -ExePath"
    }
    $wd = if ($WorkDir) { $WorkDir } else { Split-Path -Parent $ExePath }
    $launchedProc = Start-Process -FilePath $ExePath -WorkingDirectory $wd -PassThru
    $targetPid = $launchedProc.Id
    if ($SettleSeconds -gt 0) { Start-Sleep -Seconds $SettleSeconds }
  } elseif ($SettleSeconds -gt 0) {
    Start-Sleep -Seconds $SettleSeconds
  }

  $logicalCores = [Environment]::ProcessorCount
  $prevCpuByPid = @{}
  $prevSampleTime = $null
  $sampleRows = New-Object System.Collections.Generic.List[object]

  for ($idx = 0; $idx -lt $Samples; $idx++) {
    if ($idx -gt 0 -and $IntervalSeconds -gt 0) {
      Start-Sleep -Seconds $IntervalSeconds
    }
    $now = [DateTime]::UtcNow
    $tree = Get-TreePids -rootPid $targetPid
    if ($tree.Count -eq 0) {
      throw "Target Island process tree (PID $targetPid) exited prematurely."
    }

    $pids = @($tree | ForEach-Object { [int]$_.ProcessId })
    $pwsMap = Get-PrivateWorkingSetMap
    $gpu = Get-GpuMetrics -pids $pids

    $sumPrivBytes = 0.0
    $sumPrivWs = 0.0
    $sumTotalWs = 0.0
    $curCpuByPid = @{}
    $cpuDeltaSec = 0.0
    $procDetails = New-Object System.Collections.Generic.List[object]

    foreach ($p in $tree) {
      $id = [int]$p.ProcessId
      $dp = Get-Process -Id $id -ErrorAction SilentlyContinue
      if (-not $dp) { continue }
      $pb = [double]$dp.PrivateMemorySize64
      $ws = [double]$dp.WorkingSet64
      $pws = if ($pwsMap.ContainsKey($id)) { [double]$pwsMap[$id] } else { 0.0 }
      $cpuSec = 0.0
      try { $cpuSec = $dp.TotalProcessorTime.TotalSeconds } catch {}
      $curCpuByPid[$id] = $cpuSec
      if ($prevCpuByPid.ContainsKey($id)) {
        $d = $cpuSec - $prevCpuByPid[$id]
        if ($d -gt 0) { $cpuDeltaSec += $d }
      }
      $sumPrivBytes += $pb
      $sumPrivWs += $pws
      $sumTotalWs += $ws

      $role = if ($id -eq $targetPid) {
        "host-rust"
      } elseif ($p.CommandLine -match '--type=([^\s"]+)') {
        "webview-" + $Matches[1]
      } else {
        "webview-browser"
      }
      $procDetails.Add([ordered]@{
        pid = $id
        name = $dp.ProcessName
        role = $role
        private_bytes_mb = [Math]::Round($pb / 1MB, 2)
        private_ws_mb = [Math]::Round($pws / 1MB, 2)
        total_ws_mb = [Math]::Round($ws / 1MB, 2)
      })
    }

    $sysCpuPct = $null
    $oneCoreCpuPct = $null
    if ($prevSampleTime -ne $null) {
      $wall = ($now - $prevSampleTime).TotalSeconds
      if ($wall -gt 0.1) {
        $sysCpuPct = [Math]::Round(($cpuDeltaSec / ($wall * $logicalCores)) * 100.0, 2)
        $oneCoreCpuPct = [Math]::Round(($cpuDeltaSec / $wall) * 100.0, 2)
      }
    }
    $prevCpuByPid = $curCpuByPid
    $prevSampleTime = $now

    $row = [ordered]@{
      sample = $idx + 1
      utc = $now.ToString("o")
      process_count = $procDetails.Count
      private_bytes_mb = [Math]::Round($sumPrivBytes / 1MB, 2)
      private_ws_mb = [Math]::Round($sumPrivWs / 1MB, 2)
      total_ws_mb = [Math]::Round($sumTotalWs / 1MB, 2)
      sys_cpu_pct = $sysCpuPct
      one_core_cpu_pct = $oneCoreCpuPct
      gpu_dedicated_mb = $gpu.dedicated_mb
      gpu_shared_mb = $gpu.shared_mb
      gpu_engines = $gpu.engine_util_pct
      processes = $procDetails.ToArray()
    }
    $sampleRows.Add($row)
  }

  $privArr = @($sampleRows | ForEach-Object { $_.private_bytes_mb })
  $pwsArr = @($sampleRows | ForEach-Object { $_.private_ws_mb })
  $twsArr = @($sampleRows | ForEach-Object { $_.total_ws_mb })
  $cpuArr = @($sampleRows | Where-Object { $_.sys_cpu_pct -ne $null } | ForEach-Object { $_.sys_cpu_pct })
  $gpuDedArr = @($sampleRows | ForEach-Object { $_.gpu_dedicated_mb })
  $gpuShrArr = @($sampleRows | ForEach-Object { $_.gpu_shared_mb })

  $exeInfo = if ($ExePath -and (Test-Path $ExePath)) {
    [ordered]@{
      path = $ExePath
      bytes = (Get-Item $ExePath).Length
      sha256 = (Get-FileHash $ExePath -Algorithm SHA256).Hash
    }
  } else {
    $null
  }

  $cpuName = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
  $ramGb = [Math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 2)
  $gpus = @((Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name))
  $os = Get-CimInstance Win32_OperatingSystem

  $summary = [ordered]@{
    scenario = $Scenario
    measured_at_local = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss zzz")
    root_pid = $targetPid
    exe = $exeInfo
    hardware = [ordered]@{
      cpu = $cpuName
      logical_cores = $logicalCores
      ram_gb = $ramGb
      gpus = $gpus
      os = "$($os.Caption) ($($os.Version))"
    }
    notes = "total_ws_mb sums WorkingSet64 across all processes and can double-count shared DLL/WebView pages; private_bytes_mb and private_ws_mb do not."
    aggregates = [ordered]@{
      process_count_last = $sampleRows[-1].process_count
      private_bytes_avg_mb = [Math]::Round(($privArr | Measure-Object -Average).Average, 2)
      private_bytes_peak_mb = [Math]::Round(($privArr | Measure-Object -Maximum).Maximum, 2)
      private_ws_avg_mb = [Math]::Round(($pwsArr | Measure-Object -Average).Average, 2)
      private_ws_peak_mb = [Math]::Round(($pwsArr | Measure-Object -Maximum).Maximum, 2)
      total_ws_avg_mb = [Math]::Round(($twsArr | Measure-Object -Average).Average, 2)
      total_ws_peak_mb = [Math]::Round(($twsArr | Measure-Object -Maximum).Maximum, 2)
      sys_cpu_avg_pct = if ($cpuArr.Count -gt 0) { [Math]::Round(($cpuArr | Measure-Object -Average).Average, 2) } else { $null }
      gpu_dedicated_avg_mb = [Math]::Round(($gpuDedArr | Measure-Object -Average).Average, 2)
      gpu_shared_avg_mb = [Math]::Round(($gpuShrArr | Measure-Object -Average).Average, 2)
      gpu_engines_last = $sampleRows[-1].gpu_engines
    }
    samples = $sampleRows.ToArray()
  }

  $json = $summary | ConvertTo-Json -Depth 7
  if ($OutputJson) {
    $parent = Split-Path -Parent $OutputJson
    if ($parent) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
    Set-Content -Path $OutputJson -Value $json -Encoding UTF8
  }
  Write-Output $json
} finally {
  if ($StopLaunchedOnExit -and $launchedProc) {
    try {
      $tree = Get-TreePids -rootPid $launchedProc.Id
      foreach ($p in $tree) { Stop-Process -Id ([int]$p.ProcessId) -Force -ErrorAction SilentlyContinue }
      Stop-Process -Id $launchedProc.Id -Force -ErrorAction SilentlyContinue
    } catch {}
  }
}
