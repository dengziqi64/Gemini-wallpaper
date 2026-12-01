<#
.SYNOPSIS
    Gemini-wallpaper 一键同步部署与哈希校验脚本。

.DESCRIPTION
    将仓库中的 client_we.js、index.js、server.js、config.json 同步至 Antigravity 实际运行目录：
      - $env:APPDATA\AntigravityCustomCache\wallpaper-engine (client_we.js, server.js, config.json, current_we_style.css)
      - $env:APPDATA\BetterGravity\plugins\wallpaper-engine (index.js)
    同步前进行 Node 语法校验，同步后进行 SHA-256 哈希一致性校验，并支持通过 -RestartServer 参数重启后台 server.js。

.PARAMETER RestartServer
    指定后将重启后台运行中的 AntigravityCustomCache\wallpaper-engine\server.js 守护进程，并验证 127.0.0.1:43196 状态。

.EXAMPLE
    .\deploy.ps1
    仅执行语法校验、多目录同步与 SHA-256 哈希校验（不重启后台服务）。

.EXAMPLE
    .\deploy.ps1 -RestartServer
    同步并校验后重启后台 server.js 守护进程。
#>
[CmdletBinding()]
param(
    [switch]$RestartServer
)

$ErrorActionPreference = 'Stop'
$RepoRoot = $PSScriptRoot
$CustomCacheDir = Join-Path $env:APPDATA 'AntigravityCustomCache\wallpaper-engine'
$BetterGravityDir = Join-Path $env:APPDATA 'BetterGravity\plugins\wallpaper-engine'

Write-Host '=== Gemini-wallpaper 一键部署开始 ===' -ForegroundColor Cyan
Write-Host "仓库目录: $RepoRoot"

# 1. 基础存在性与 JS 语法校验
$requiredFiles = @('client_we.js', 'index.js', 'server.js', 'config.json')
foreach ($f in $requiredFiles) {
    $full = Join-Path $RepoRoot $f
    if (-not (Test-Path -LiteralPath $full)) {
        throw "缺少必要文件: $full"
    }
}

$clientHash = (Get-FileHash -Algorithm SHA256 (Join-Path $RepoRoot 'client_we.js')).Hash
$indexHash = (Get-FileHash -Algorithm SHA256 (Join-Path $RepoRoot 'index.js')).Hash
if ($clientHash -ne $indexHash) {
    Write-Warning "仓库内 client_we.js 与 index.js 哈希不一致！建议先将 client_we.js 同步至 index.js。"
}

$nodeCmd = Get-Command node -All -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandType -eq 'Application' -and (Get-Item -LiteralPath $_.Source -ErrorAction SilentlyContinue).Length -gt 100000 } |
    Select-Object -First 1
if (-not $nodeCmd) {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1
}

if ($nodeCmd) {
    foreach ($js in @('client_we.js', 'index.js', 'server.js')) {
        $jsPath = Join-Path $RepoRoot $js
        $checkProc = Start-Process -FilePath $nodeCmd.Source -ArgumentList @('--check', $jsPath) -Wait -NoNewWindow -PassThru
        if ($checkProc.ExitCode -ne 0) {
            throw "Node 语法检查失败 (ExitCode=$($checkProc.ExitCode)): $jsPath"
        }
    }
    Write-Host "[OK] Node 语法校验通过 (client_we.js / index.js / server.js)" -ForegroundColor Green
} else {
    Write-Warning '未找到 node 命令，跳过 JS 语法检查。'
}

# 2. 定义目标映射并执行同步
$null = New-Item -ItemType Directory -Path $CustomCacheDir -Force
$null = New-Item -ItemType Directory -Path $BetterGravityDir -Force

$syncMap = @(
    @{ Name = 'client_we.js'; Src = (Join-Path $RepoRoot 'client_we.js'); Dst = (Join-Path $CustomCacheDir 'client_we.js') },
    @{ Name = 'server.js';    Src = (Join-Path $RepoRoot 'server.js');    Dst = (Join-Path $CustomCacheDir 'server.js') },
    @{ Name = 'config.json';  Src = (Join-Path $RepoRoot 'config.json');  Dst = (Join-Path $CustomCacheDir 'config.json') },
    @{ Name = 'index.js';     Src = (Join-Path $RepoRoot 'index.js');     Dst = (Join-Path $BetterGravityDir 'index.js') }
)

$verifyRows = @()
$hasMismatch = $false

foreach ($item in $syncMap) {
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
    $nodeProcs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object {
        $_.CommandLine -and $_.CommandLine -like '*AntigravityCustomCache*wallpaper-engine*server.js*'
    }
    foreach ($p in $nodeProcs) {
        Write-Host "停止旧 server.js 进程 (PID: $($p.ProcessId))"
        Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Milliseconds 400

    $daemonVbs = Join-Path $CustomCacheDir 'daemon.vbs'
    if (Test-Path -LiteralPath $daemonVbs) {
        $launchCmd = "wscript.exe `"$daemonVbs`""
        $res = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $launchCmd }
        if ($res.ReturnValue -ne 0) {
            Start-Process -FilePath 'wscript.exe' -ArgumentList "`"$daemonVbs`"" -WindowStyle Hidden
        }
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
