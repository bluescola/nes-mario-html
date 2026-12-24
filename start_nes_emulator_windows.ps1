param(
  [int]$Port = 8090
)

$ErrorActionPreference = "Stop"

Set-Location -Path $PSScriptRoot
$url = "http://127.0.0.1:$Port"

function Test-PythonCandidate {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$Candidate
  )

  try {
    & $Candidate.Command @($Candidate.PrefixArgs + @("-V")) *> $null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  }
}

function Find-Python {
  $candidates = @()

  $candidates += @{
    Name = "py -3"
    Command = "py"
    PrefixArgs = @("-3")
  }

  $local312 = Join-Path $env:LocalAppData "Programs\Python\Python312\python.exe"
  if (Test-Path $local312) {
    $candidates += @{
      Name = $local312
      Command = $local312
      PrefixArgs = @()
    }
  }

  $local311 = Join-Path $env:LocalAppData "Programs\Python\Python311\python.exe"
  if (Test-Path $local311) {
    $candidates += @{
      Name = $local311
      Command = $local311
      PrefixArgs = @()
    }
  }

  $cmdPython = Get-Command python -ErrorAction SilentlyContinue
  if ($cmdPython -and $cmdPython.Source -notmatch "\\WindowsApps\\python.exe$") {
    $candidates += @{
      Name = "python"
      Command = "python"
      PrefixArgs = @()
    }
  }

  $cmdPython3 = Get-Command python3 -ErrorAction SilentlyContinue
  if ($cmdPython3 -and $cmdPython3.Source -notmatch "\\WindowsApps\\python3.exe$") {
    $candidates += @{
      Name = "python3"
      Command = "python3"
      PrefixArgs = @()
    }
  }

  foreach ($candidate in $candidates) {
    if (Test-PythonCandidate -Candidate $candidate) {
      return $candidate
    }
  }

  return $null
}

function Install-Python {
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Host "[INFO] Installing Python via winget..."
    $wingetArgs = @(
      "install",
      "-e",
      "--id", "Python.Python.3.12",
      "--source", "winget",
      "--scope", "user",
      "--accept-package-agreements",
      "--accept-source-agreements",
      "--disable-interactivity",
      "--silent"
    )

    try {
      $p = Start-Process -FilePath "winget" -ArgumentList $wingetArgs -PassThru
      if (-not $p.WaitForExit(180000)) {
        try { $p.Kill() } catch {}
        Write-Warning "winget timeout (>180s)."
      }
    } catch {
      Write-Warning "winget install failed: $($_.Exception.Message)"
    }
  }

  $candidate = Find-Python
  if ($candidate) {
    return $true
  }

  Write-Host "[INFO] Downloading Python installer from python.org..."
  $installerUrl = "https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe"
  $installerFile = Join-Path $env:TEMP "python-3.12.10-amd64.exe"

  try {
    Invoke-WebRequest -Uri $installerUrl -OutFile $installerFile
    Start-Process -FilePath $installerFile -ArgumentList "/quiet InstallAllUsers=0 PrependPath=1 Include_launcher=1 Include_test=0" -Wait
  } catch {
    Write-Warning "python.org install failed: $($_.Exception.Message)"
  }

  return [bool](Find-Python)
}

function Start-Server {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$Candidate
  )

  $exe = $Candidate.Command
  if ($exe.Contains(" ")) {
    $exe = '"' + $exe + '"'
  }

  $parts = @($exe) + $Candidate.PrefixArgs + @("-m", "http.server", "$Port", "--bind", "127.0.0.1")
  $serverCmd = $parts -join " "

  Write-Host "[INFO] Using Python: $($Candidate.Name)"
  Write-Host "[INFO] Starting NES emulator server at $url ..."
  Start-Process -FilePath "cmd.exe" -ArgumentList "/k", $serverCmd | Out-Null

  Start-Sleep -Seconds 1
  Start-Process $url | Out-Null
  Write-Host "[INFO] Browser opened. To stop server, close the 'NES Emulator Server' window."
}

$python = Find-Python
if (-not $python) {
  Write-Host "[INFO] Python not found. Auto-installing Python..."
  [void](Install-Python)
  $python = Find-Python
}

if (-not $python) {
  Write-Error "[ERROR] Python still not found after install. Disable python.exe/python3.exe App execution aliases and retry."
  exit 1
}

Start-Server -Candidate $python
exit 0
