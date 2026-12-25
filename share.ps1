# Start the NITA After Hours server and print a public Cloudflare link (https://xxxx.trycloudflare.com).
# Windows. Downloads cloudflared next to this script if it is not installed.
# Usage (PowerShell):  powershell -ExecutionPolicy Bypass -File share.ps1     (Ctrl+C stops it)
$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot

$py = $null
foreach ($c in 'py', 'python', 'python3') {
  if (Get-Command $c -ErrorAction SilentlyContinue) {
    & $c -c "import sys; sys.exit(sys.version_info < (3, 11))" 2>$null
    if ($LASTEXITCODE -eq 0) { $py = $c; break }
  }
}
if (-not $py -and (Get-Command winget -ErrorAction SilentlyContinue)) {
  Write-Host 'Python not found, installing Python 3.12 (one time)...'
  winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements | Out-Host
  $env:PATH = [Environment]::GetEnvironmentVariable('PATH', 'User') + ';' + [Environment]::GetEnvironmentVariable('PATH', 'Machine')
  foreach ($c in 'py', 'python') {
    if (Get-Command $c -ErrorAction SilentlyContinue) {
      & $c -c "import sys; sys.exit(sys.version_info < (3, 11))" 2>$null
      if ($LASTEXITCODE -eq 0) { $py = $c; break }
    }
  }
}
if (-not $py) { Write-Host 'Python 3.11 or newer is required: install it from https://www.python.org/downloads/ and run this again.'; exit 1 }

$backup = $args -contains '--backup'
if (-not $backup -and -not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
  $bin = Join-Path $PSScriptRoot '.bin'
  $exe = Join-Path $bin 'cloudflared.exe'
  if (-not (Test-Path $exe)) {
    New-Item -ItemType Directory -Force $bin | Out-Null
    $arch = if ([Environment]::Is64BitOperatingSystem) { 'amd64' } else { '386' }
    Write-Host "Downloading cloudflared ($arch)..."
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -OutFile $exe "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-$arch.exe"
  }
  $env:PATH = "$bin;$env:PATH"
}

$port = 8765
while ($port -lt 8800) {
  try { $l = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port); $l.Start(); $l.Stop(); break } catch { $port++ }
}
$env:PORT = "$port"
if ($port -ne 8765) { Write-Host "Port 8765 is busy (another copy may be running), using port $port." }

Write-Host 'Starting server; the public link appears below in a few seconds.'
& $py -B -u share.py @args
