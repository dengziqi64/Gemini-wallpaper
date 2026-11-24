$ErrorActionPreference = 'SilentlyContinue'
$scriptPath = 'C:\Users\18947\AppData\Roaming\AntigravityCustomCache\wallpaper-engine\server.js'
$workDir = 'C:\Users\18947\AppData\Roaming\AntigravityCustomCache\wallpaper-engine'

if (-not (Test-Path -LiteralPath $scriptPath)) { exit 1 }

$candidates = @(
  'D:\node.exe',
  (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source),
  'C:\Users\18947\AppData\Local\Programs\antigravity\Antigravity.exe'
)
$nodePath = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
if (-not $nodePath) { exit 2 }

if ($nodePath -like '*Antigravity.exe') {
  $env:ELECTRON_RUN_AS_NODE = "1"
}

Start-Process -FilePath $nodePath -ArgumentList "`"$scriptPath`"" -WorkingDirectory $workDir -WindowStyle Hidden
