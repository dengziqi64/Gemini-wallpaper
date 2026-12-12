$ErrorActionPreference = 'SilentlyContinue'
$workDir = Join-Path $env:APPDATA 'AntigravityCustomCache\wallpaper-engine'
$scriptPath = Join-Path $workDir 'server.js'

if (-not (Test-Path -LiteralPath $scriptPath)) { exit 1 }

# 优先使用独立 node.exe (CreateNoWindow 零黑框，且在官方更新关闭 Antigravity.exe 时服务全程存活)，无独立 Node 时回退到 Antigravity.exe
$candidates = @(
  (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source),
  (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
  (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'),
  (Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe')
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
