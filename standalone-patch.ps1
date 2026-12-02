<#
.SYNOPSIS
    Antigravity 独立版 app.asar 引导包安装与官方还原脚本（无 BetterGravity 依赖）。

.DESCRIPTION
    用于在 Antigravity 客户端首次部署或官方自动更新覆盖 resources\app.asar 后，
    安全地重新打包并部署脱离 BetterGravity 的独立引导版 app.asar，或随时一键还原官方备份。

.PARAMETER Install
    将官方/宿主 app.asar 备份为 _app.asar（如尚未备份或刚被更新覆盖），并打包写入纯净独立版 app.asar。

.PARAMETER Restore
    从 app.asar.official.bak（或 _app.asar）还原客户端 resources\app.asar。

.PARAMETER ResourcesDir
    指定 Antigravity resources 目录，默认为 $env:LOCALAPPDATA\Programs\antigravity\resources。

.EXAMPLE
    .\standalone-patch.ps1 -Install
    安装或重应用独立引导版 app.asar。

.EXAMPLE
    .\standalone-patch.ps1 -Restore
    还原官方原版（或 _app.asar）客户端。
#>
[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$Restore,
    [string]$ResourcesDir = (Join-Path $env:LOCALAPPDATA 'Programs\antigravity\resources')
)

$ErrorActionPreference = 'Stop'

if ($Install -eq $Restore) {
    throw '请明确指定 -Install 或 -Restore 其中之一。'
}

if (-not (Test-Path -LiteralPath $ResourcesDir)) {
    throw "未找到 Antigravity resources 目录: $ResourcesDir"
}

function Read-AsarMetadata {
    param([string]$AsarPath)
    $bytes = [System.IO.File]::ReadAllBytes($AsarPath)
    if ($bytes.Length -lt 16) {
        throw "无效的 ASAR 文件: $AsarPath"
    }
    $baseOffset = 8 + [BitConverter]::ToInt32($bytes, 4)
    $headerLen = [BitConverter]::ToInt32($bytes, 12)
    $headerJson = [System.Text.Encoding]::UTF8.GetString($bytes, 16, $headerLen).TrimEnd("`0")
    $header = $headerJson | ConvertFrom-Json
    return [PSCustomObject]@{
        Bytes      = $bytes
        BaseOffset = $baseOffset
        Header     = $header
    }
}

function Read-AsarPackageVersion {
    param([string]$AsarPath)
    try {
        $meta = Read-AsarMetadata -AsarPath $AsarPath
        $pkgProp = $meta.Header.files.'package.json'
        if ($pkgProp) {
            $off = $meta.BaseOffset + [int]$pkgProp.offset
            $sz = [int]$pkgProp.size
            $pkgJson = [System.Text.Encoding]::UTF8.GetString($meta.Bytes, $off, $sz) | ConvertFrom-Json
            if ($pkgJson.version) {
                return [string]$pkgJson.version
            }
        }
    } catch {}
    return '2.37.0'
}

function Test-IsStandaloneBootstrapAsar {
    param([string]$AsarPath)
    if (-not (Test-Path -LiteralPath $AsarPath)) { return $false }
    try {
        $item = Get-Item -LiteralPath $AsarPath
        if ($item.Length -gt 262144) { return $false }
        $meta = Read-AsarMetadata -AsarPath $AsarPath
        $names = @($meta.Header.files.PSObject.Properties.Name | Sort-Object)
        if (($names -join ',') -ne 'index.js,package.json') { return $false }
        $idxProp = $meta.Header.files.'index.js'
        $idxText = [System.Text.Encoding]::UTF8.GetString($meta.Bytes, $meta.BaseOffset + [int]$idxProp.offset, [int]$idxProp.size)
        return ($idxText -notmatch '\.bettergravity')
    } catch {
        return $false
    }
}

function Write-StandaloneAsar {
    param(
        [string]$OutPath,
        [byte[]]$IndexBytes,
        [byte[]]$PackageBytes
    )
    $headerObj = [ordered]@{
        files = [ordered]@{
            'index.js'     = [ordered]@{ size = $IndexBytes.Length; offset = '0' }
            'package.json' = [ordered]@{ size = $PackageBytes.Length; offset = [string]$IndexBytes.Length }
        }
    }
    $headerJson = $headerObj | ConvertTo-Json -Compress -Depth 5
    $headerBytes = [System.Text.Encoding]::UTF8.GetBytes($headerJson)
    $strLen = $headerBytes.Length
    $alignedLen = ($strLen + 3) -band (-bnot 3)
    $padCount = $alignedLen - $strLen

    $ms = New-Object System.IO.MemoryStream
    $bw = New-Object System.IO.BinaryWriter($ms)
    $bw.Write([uint32]4)
    $bw.Write([uint32]($alignedLen + 8))
    $bw.Write([uint32]($alignedLen + 4))
    $bw.Write([uint32]$strLen)
    $bw.Write($headerBytes)
    if ($padCount -gt 0) {
        $bw.Write((New-Object byte[] $padCount))
    }
    $bw.Write($IndexBytes)
    $bw.Write($PackageBytes)
    $bw.Flush()
    [System.IO.File]::WriteAllBytes($OutPath, $ms.ToArray())
    $bw.Dispose()
    $ms.Dispose()
}

$appAsarPath = Join-Path $ResourcesDir 'app.asar'
$origAsarPath = Join-Path $ResourcesDir '_app.asar'
$officialBakPath = Join-Path $ResourcesDir 'app.asar.official.bak'

if ($Install) {
    $bootstrapPath = Join-Path $PSScriptRoot 'standalone-bootstrap.js'
    if (-not (Test-Path -LiteralPath $bootstrapPath)) {
        throw "缺少引导入口文件: $bootstrapPath"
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
        $proc = Start-Process -FilePath $nodeCmd.Source -ArgumentList @('--check', $bootstrapPath) -Wait -NoNewWindow -PassThru
        if ($proc.ExitCode -ne 0) {
            throw "standalone-bootstrap.js 语法校验失败 (ExitCode=$($proc.ExitCode))"
        }
        Write-Host "[OK] Node 语法校验通过 ($($nodeCmd.Source))" -ForegroundColor Green
    } else {
        Write-Warning '未找到独立的系统 node.exe（已跳过 Antigravity\bin\node.exe 垫片），跳过 JS 语法检查。'
    }

    # 若当前 app.asar 不是独立轻量引导包（例如客户端自动更新覆写了 app.asar），则先同步为 _app.asar 与官方备份
    if ((Test-Path -LiteralPath $appAsarPath) -and -not (Test-IsStandaloneBootstrapAsar -AsarPath $appAsarPath)) {
        $currentSize = (Get-Item -LiteralPath $appAsarPath).Length
        if ($currentSize -gt 1048576) {
            Write-Host "[INFO] 检测到宿主 app.asar 为完整客户端包 ($([math]::Round($currentSize / 1MB, 2)) MB)，正在更新 _app.asar..." -ForegroundColor Yellow
            Copy-Item -LiteralPath $appAsarPath -Destination $officialBakPath -Force
            Copy-Item -LiteralPath $appAsarPath -Destination $origAsarPath -Force
        }
    }

    if (-not (Test-Path -LiteralPath $origAsarPath)) {
        if (Test-Path -LiteralPath $officialBakPath) {
            Copy-Item -LiteralPath $officialBakPath -Destination $origAsarPath -Force
            Write-Host "[OK] 已从 app.asar.official.bak 恢复 _app.asar" -ForegroundColor Green
        } else {
            throw "未找到 _app.asar 或 app.asar.official.bak，无法构建独立引导包。"
        }
    }

    $hostVersion = Read-AsarPackageVersion -AsarPath $origAsarPath
    $pkgObj = [ordered]@{
        name        = 'antigravity'
        productName = 'Antigravity'
        version     = $hostVersion
        private     = $true
        main        = 'index.js'
    }
    $pkgJsonText = $pkgObj | ConvertTo-Json -Depth 3
    $idxBytes = [System.IO.File]::ReadAllBytes($bootstrapPath)
    $pkgBytes = [System.Text.Encoding]::UTF8.GetBytes($pkgJsonText)

    Write-StandaloneAsar -OutPath $appAsarPath -IndexBytes $idxBytes -PackageBytes $pkgBytes

    if (-not (Test-IsStandaloneBootstrapAsar -AsarPath $appAsarPath)) {
        throw '校验失败：新生成的 app.asar 未通过结构自检。'
    }

    Write-Host "[OK] 独立引导版 app.asar 已安装 (version=$hostVersion, size=$((Get-Item -LiteralPath $appAsarPath).Length) bytes)" -ForegroundColor Green
    Write-Host "[TIP] 请重启 Antigravity 使改动生效。" -ForegroundColor Cyan
}

if ($Restore) {
    $src = $null
    if (Test-Path -LiteralPath $officialBakPath) {
        $src = $officialBakPath
    } elseif (Test-Path -LiteralPath $origAsarPath) {
        $src = $origAsarPath
    } else {
        throw "未找到可还原的备份 ($officialBakPath 或 $origAsarPath)。"
    }

    Copy-Item -LiteralPath $src -Destination $appAsarPath -Force
    Write-Host "[OK] 已从 $src 还原 $appAsarPath" -ForegroundColor Green
    Write-Host "[TIP] 请重启 Antigravity 使还原生效。" -ForegroundColor Cyan
}
