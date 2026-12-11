$ErrorActionPreference = 'SilentlyContinue'
$workDir = Join-Path $env:APPDATA 'AntigravityCustomCache\wallpaper-engine'
$scriptPath = Join-Path $workDir 'server.js'

if (-not (Test-Path -LiteralPath $scriptPath)) { exit 1 }

# 优先使用 GUI 子系统的 Antigravity.exe (零控制台窗口)
$candidates = @(
  (Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'),
  (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source),
  (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
  (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
)
$nodePath = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
if (-not $nodePath) { exit 2 }

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $nodePath
$psi.Arguments = "`"$scriptPath`""
$psi.WorkingDirectory = $workDir
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
if ($nodePath -like '*Antigravity.exe') {
  $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
}
[System.Diagnostics.Process]::Start($psi) | Out-Null
