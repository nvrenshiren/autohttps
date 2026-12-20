#Requires -Version 7.2
param(
    [string]$Version,
    [string]$Directory,
    [switch]$IncludeInstaller,
    [switch]$VerifyOnly
)

$ErrorActionPreference = 'Stop'
$keyNames = 'TAURI_SIGNING_PRIVATE_KEY','TAURI_SIGNING_PRIVATE_KEY_PASSWORD'
$credentials = @{}
if ($env:GITHUB_ACTIONS -and !$VerifyOnly) {
    foreach ($name in $keyNames) {
        $credentials[$name] = [Environment]::GetEnvironmentVariable($name)
        [Environment]::SetEnvironmentVariable($name, $null)
    }
}
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$base = (Get-Content -LiteralPath "$root/crates/desktop/tauri.conf.json" -Raw | ConvertFrom-Json).version
if (!$Version) { $Version = $base }
if ($Version -cnotmatch ('^' + [regex]::Escape($base) + '(-dev\.\d+)?$')) { throw '无效的发行版本。' }
if (!$Directory) {
    $metadata = cargo metadata --manifest-path "$root/Cargo.toml" --locked --no-deps --format-version 1 | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { throw '无法读取 Cargo 输出目录。' }
    $Directory = Join-Path $metadata.target_directory 'release'
}
$dir = (Resolve-Path -LiteralPath $Directory).Path
$prefix = "autohttps-windows-x86_64-v$Version"
$files = @("$prefix.exe", "$prefix-portable.zip")
if ($IncludeInstaller) { $files += "$prefix-setup.exe" }
$manifest = Join-Path $dir "$prefix-SHA256SUMS.txt"

function Invoke-ArtifactSigner([string]$Path) {
    $psi = [Diagnostics.ProcessStartInfo]::new((Get-Command node.exe | Select-Object -First 1).Source)
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    foreach ($item in @("$root/frontend/node_modules/@tauri-apps/cli/tauri.js", 'signer', 'sign', '--app-version', $Version, $Path)) {
        $psi.ArgumentList.Add($item)
    }
    # 仅签名子进程接收密钥。CI 禁止回退到开发机的身份。
    $null = $psi.Environment.Remove('TAURI_SIGNING_PRIVATE_KEY_PATH')
    if ($env:GITHUB_ACTIONS) {
        foreach ($name in $keyNames) { $psi.Environment[$name] = $credentials[$name] }
    } else {
        $local = Join-Path $HOME '.tauri/autohttps'
        $pub = [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PSScriptRoot/autohttps.pub"))
        if ([IO.File]::ReadAllText("$local/updater.key.pub").Trim() -cne $pub) { throw '本机公钥与仓库不匹配。' }
        $password = ConvertTo-SecureString ([IO.File]::ReadAllText("$local/password.dpapi"))
        try {
            $psi.Environment['TAURI_SIGNING_PRIVATE_KEY_PASSWORD'] = [Net.NetworkCredential]::new('', $password).Password
            $psi.Environment['TAURI_SIGNING_PRIVATE_KEY'] = [IO.File]::ReadAllText("$local/updater.key").Trim()
        } finally { $password.Dispose() }
    }
    foreach ($name in $keyNames) {
        if ([string]::IsNullOrWhiteSpace($psi.Environment[$name])) { throw "缺少 $name" }
    }
    $process = [Diagnostics.Process]::Start($psi)
    try {
        $process.BeginOutputReadLine()
        $process.BeginErrorReadLine()
        $process.WaitForExit()
        if ($process.ExitCode -ne 0) { throw "Tauri 签名失败 $Path" }
    } finally { $process.Dispose() }
}

$checks = foreach ($name in $files) {
    $artifact = Join-Path $dir $name
    $hash = (Get-FileHash -LiteralPath $artifact).Hash
    if (!$VerifyOnly) { Invoke-ArtifactSigner $artifact }
    & "$PSScriptRoot/verify.ps1" -File $artifact -Version $Version
    if ((Get-FileHash -LiteralPath $artifact).Hash -ne $hash) { throw "文件在签名期间被修改 $name" }
    "$($hash.ToLowerInvariant())  $name"
    "$((Get-FileHash -LiteralPath "$artifact.sig").Hash.ToLowerInvariant())  $name.sig"
}
if (!$VerifyOnly) { [IO.File]::WriteAllLines($manifest, [string[]]$checks) }
if (([IO.File]::ReadAllLines($manifest) -join "`n") -cne ($checks -join "`n")) {
    throw 'SHA-256 清单不符。'
}
Write-Host "SHA-256 已核对 $manifest"
