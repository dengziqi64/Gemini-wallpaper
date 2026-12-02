<#
.SYNOPSIS
    Gemini-wallpaper 独立部署与哈希校验脚本。

.DESCRIPTION
    将仓库中的 client_we.js、server.js、config.json 同步至独立运行目录：
      - $env:APPDATA\AntigravityCustomCache\wallpaper-engine (client_we.js, server.js, config.json, current_we_style.css)
    同步前进行 Node 语法校验，同步后进行 SHA-256 哈希一致性校验，并支持通过 -RestartServer 参数重启后台 server.js。

.PARAMETER RestartServer
    指定后将重启后台运行中的 AntigravityCustomCache\wallpaper-engine\server.js 守护进程，并验证 127.0.0.1:43196 状态。

.PARAMETER ResetConfig
    强制用仓库默认 config.json 覆盖运行目录中的用户配置。未指定且运行目录已存在 config.json 时自动保留用户配置。

.EXAMPLE
    .\deploy.ps1
    仅执行语法校验、目录同步与 SHA-256 哈希校验（默认保留已有 config.json，不重启后台服务）。

.EXAMPLE
    .\deploy.ps1 -RestartServer
    同步并校验后重启后台 server.js 守护进程（默认保留已有 config.json）。
#>
[CmdletBinding()]
param(
    [switch]$RestartServer,
    [switch]$ResetConfig
)

$ErrorActionPreference = 'Stop'
$RepoRoot = $PSScriptRoot
$CustomCacheDir = Join-Path $env:APPDATA 'AntigravityCustomCache\wallpaper-engine'

Write-Host '=== Gemini-wallpaper 独立部署开始 ===' -ForegroundColor Cyan
Write-Host "仓库目录: $RepoRoot"

# 1. 基础存在性与 JS 语法校验
$requiredFiles = @('client_we.js', 'server.js', 'config.json')
foreach ($f in $requiredFiles) {
    $full = Join-Path $RepoRoot $f
    if (-not (Test-Path -LiteralPath $full)) {
        throw "缺少必要文件: $full"
    }
}

$nodeCmd = Get-Command node -All -ErrorAction SilentlyContinue |
    Where-Object {
        $_.CommandType -eq 'Application' -and
        $_.Source -notmatch '[\\/]Antigravity[\\/]bin[\\/]node\.exe$' -and
        (Get-Item -LiteralPath $_.Source -ErrorAction SilentlyContinue).Length -gt 100000
    } |
    Select-Object -First 1
if (-not $nodeCmd) {
    $fallbackNode = @('D:\node.exe', "$env:ProgramFiles\nodejs\node.exe", "$env:LOCALAPPDATA\Programs\nodejs\node.exe") |
        Where-Object { (Test-Path -LiteralPath $_) -and (Get-Item -LiteralPath $_ -ErrorAction SilentlyContinue).Length -gt 100000 } |
        Select-Object -First 1
    if ($fallbackNode) {
        $nodeCmd = [PSCustomObject]@{ Source = $fallbackNode }
    }
}

if ($nodeCmd) {
    $jsCheckList = @('client_we.js', 'server.js')
    if (Test-Path -LiteralPath (Join-Path $RepoRoot 'standalone-bootstrap.js')) {
        $jsCheckList += 'standalone-bootstrap.js'
    }
    foreach ($js in $jsCheckList) {
        $jsPath = Join-Path $RepoRoot $js
        $checkProc = Start-Process -FilePath $nodeCmd.Source -ArgumentList @('--check', $jsPath) -Wait -NoNewWindow -PassThru
        if ($checkProc.ExitCode -ne 0) {
            throw "Node 语法检查失败 (ExitCode=$($checkProc.ExitCode)): $jsPath"
        }
    }
    Write-Host "[OK] Node 语法校验通过 ($($jsCheckList -join ' / '))" -ForegroundColor Green
} else {
    Write-Warning '未找到 node 命令，跳过 JS 语法检查。'
}

# 2. 同步至 AntigravityCustomCache\wallpaper-engine
$null = New-Item -ItemType Directory -Path $CustomCacheDir -Force

$syncMap = @(
    @{ Name = 'client_we.js'; Src = (Join-Path $RepoRoot 'client_we.js'); Dst = (Join-Path $CustomCacheDir 'client_we.js'); PreserveExisting = $false },
    @{ Name = 'server.js';    Src = (Join-Path $RepoRoot 'server.js');    Dst = (Join-Path $CustomCacheDir 'server.js');    PreserveExisting = $false },
    @{ Name = 'config.json';  Src = (Join-Path $RepoRoot 'config.json');  Dst = (Join-Path $CustomCacheDir 'config.json');  PreserveExisting = (-not $ResetConfig) }
)

$verifyRows = @()
$hasMismatch = $false

foreach ($item in $syncMap) {
    if ($item.PreserveExisting -and (Test-Path -LiteralPath $item.Dst)) {
        $dstHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $item.Dst).Hash
        Write-Host "[SKIP] 已保留用户运行配置: $($item.Dst) (如需重置请传入 -ResetConfig)" -ForegroundColor Yellow
        $verifyRows += [PSCustomObject]@{
            File   = $item.Name
            Status = 'PRESERVED'
            SHA256 = $dstHash.Substring(0, 16) + '...'
            Target = $item.Dst
        }
        continue
    }
    Copy-Item -LiteralPath $item.Src -Destination $item.Dst -Force
    $srcHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $item.Src).Hash
    $dstHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $item.Dst).Hash
    $matched = ($srcHash -eq $dstHash)
    if (-not $matched) {
        $hasMismatch = $true
    }
    $verifyRows += [PSCustomObject]@{
        File   = $item.Name
        Status = if ($matched) { 'MATCH' } else { 'MISMATCH' }
        SHA256 = $dstHash.Substring(0, 16) + '...'
        Target = $item.Dst
    }
}

# 3. 同步提取 current_we_style.css（供外部样式参考与核验）
$clientContent = Get-Content -LiteralPath (Join-Path $RepoRoot 'client_we.js') -Raw -Encoding UTF8
if ($clientContent -match 'style\.textContent = `([\s\S]*?)`;') {
    $extractedCss = $Matches[1]
    $cssOutPath = Join-Path $CustomCacheDir 'current_we_style.css'
    [System.IO.File]::WriteAllText($cssOutPath, $extractedCss, [System.Text.UTF8Encoding]::new($false))
    Write-Host "[OK] 已更新样式快照: $cssOutPath" -ForegroundColor Green
}

Write-Host "`n--- SHA-256 哈希校验结果 ---" -ForegroundColor Cyan
$verifyRows | Format-Table -AutoSize

if ($hasMismatch) {
    throw '部署失败：存在文件 SHA-256 哈希不一致！'
}

# 4. 可选重启后台 server.js 守护进程
if ($RestartServer) {
    Write-Host '正在重启后台 server.js 守护进程...' -ForegroundColor Yellow
    $weProcs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe' OR Name = 'Antigravity.exe'" | Where-Object {
        $_.CommandLine -and $_.CommandLine -like '*server.js*' -and (
            $_.CommandLine -like '*AntigravityCustomCache*wallpaper-engine*' -or
            $_.ExecutablePath -like '*antigravity*'
        )
    }
    foreach ($p in $weProcs) {
        if ($p.CommandLine -like '*server.js*') {
            Write-Host "停止旧 server.js 进程 (PID: $($p.ProcessId))"
            Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
        }
    }
    Start-Sleep -Milliseconds 400

    $daemonVbs = Join-Path $CustomCacheDir 'daemon.vbs'
    $startPs1 = Join-Path $CustomCacheDir 'start_we_server.ps1'
    if (Test-Path -LiteralPath $daemonVbs) {
        $launchCmd = "wscript.exe `"$daemonVbs`""
        $res = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $launchCmd }
        if ($res.ReturnValue -ne 0) {
            Start-Process -FilePath 'wscript.exe' -ArgumentList "`"$daemonVbs`"" -WindowStyle Hidden
        }
    } elseif (Test-Path -LiteralPath $startPs1) {
        powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File $startPs1
    } else {
        $serverTarget = Join-Path $CustomCacheDir 'server.js'
        $launchCmd = "node `"$serverTarget`""
        $null = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $launchCmd }
    }

    $ready = $false
    for ($i = 0; $i -lt 15; $i++) {
        Start-Sleep -Milliseconds 350
        try {
            $status = Invoke-RestMethod -Uri 'http://127.0.0.1:43196/api/status' -TimeoutSec 2
            if ($status.status -eq 'ok') {
                Write-Host "[OK] 后台 server.js 已就绪 (saturate=$($status.config.saturate), totalCount=$($status.totalCount))" -ForegroundColor Green
                $ready = $true
                break
            }
        } catch {}
    }
    if (-not $ready) {
        Write-Warning '已触发 server.js 启动，但 127.0.0.1:43196/api/status 暂未响应，请检查 server.log。'
    }
} else {
    Write-Host '[INFO] 未指定 -RestartServer，跳过重启后台 server.js（如需重启可运行 .\deploy.ps1 -RestartServer）。' -ForegroundColor DarkGray
}

Write-Host '=== 部署完成 ===' -ForegroundColor Cyan
