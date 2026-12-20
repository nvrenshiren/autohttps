#Requires -Version 7.4
param(
    [string]$Version,
    [string]$Directory,
    [string]$OriginalApp,
    [string]$SignedApp,
    [switch]$IncludeInstaller,
    [switch]$StageForSignPath
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$config = Get-Content -LiteralPath "$root/crates/desktop/tauri.conf.json" -Raw | ConvertFrom-Json
if (!$Version) { $Version = $config.version }
if ($Version -cne $config.version -and $Version -cnotmatch ('^' + [regex]::Escape($config.version) + '-dev\.\d+$')) {
    throw '无效的发行版本。'
}
if ($OriginalApp) {
    if (!$Directory -or $IncludeInstaller -or $StageForSignPath) { throw '外部构建只允许封装到指定的便携目录。' }
    $original = (Resolve-Path -LiteralPath $OriginalApp).Path
} else {
    $metadata = cargo metadata --manifest-path "$root/Cargo.toml" --locked --no-deps --format-version 1 | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or ($metadata.packages | Where-Object name -eq desktop).version -cne $config.version) {
        throw 'Cargo 与 Tauri 版本不一致。'
    }
    $release = Join-Path $metadata.target_directory 'release'
    $original = Join-Path $release 'desktop.exe'
}
$prefix = "autohttps-windows-x86_64-v$Version"
if (!$Directory) { $Directory = $release }
$dest = [IO.Path]::GetFullPath($Directory)
New-Item -ItemType Directory -Path $dest -Force | Out-Null

function Assert-Application([string]$Path, [bool]$Signed) {
    $info = (Get-Item -LiteralPath $Path).VersionInfo
    if ($info.ProductName -cne $config.productName -or $info.ProductVersion -cne $Version -or $info.FileVersion -cne $Version) {
        throw "PE 产品名或版本不符 $Path"
    }
    $signature = Get-AuthenticodeSignature -LiteralPath $Path
    if ($Signed) {
        if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate -or
            $signature.SignerCertificate.GetNameInfo('SimpleName', $false) -cne 'SignPath Foundation') {
            throw "发布者签名或时间戳无效 $Path"
        }
    } elseif ($signature.Status -ne 'NotSigned') {
        throw "预期为本次构建的未签名文件 $Path"
    }
}

function Assert-SameBytes([string]$First, [string]$Second) {
    if ((Get-FileHash -LiteralPath $First).Hash -ne (Get-FileHash -LiteralPath $Second).Hash) {
        throw "封装改变了程序内容 $Second"
    }
}

Assert-Application $original $false
if ($StageForSignPath) {
    if (Get-ChildItem -LiteralPath $dest -Force) { throw '提交给 SignPath 的目录必须为空。' }
    Copy-Item -LiteralPath $original -Destination "$dest/autohttps.exe"
    Assert-SameBytes $original "$dest/autohttps.exe"
    return
}
if ($SignedApp -and $IncludeInstaller) { throw '当前 SignPath 策略仅覆盖便携版应用。' }
$source = if ($SignedApp) { (Resolve-Path -LiteralPath $SignedApp).Path } else { $original }
if ($SignedApp) { Assert-Application $source $true }

$exe = Join-Path $dest "$prefix.exe"
Copy-Item -LiteralPath $source -Destination $exe
Assert-SameBytes $source $exe
$zip = Join-Path $dest "$prefix-portable.zip"
$stream = [IO.File]::Create($zip)
try {
    $archive = [IO.Compression.ZipArchive]::new($stream, 'Create')
    try {
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $exe, "$prefix-portable/autohttps.exe") | Out-Null
    } finally { $archive.Dispose() }
} finally { $stream.Dispose() }
$archive = [IO.Compression.ZipFile]::OpenRead($zip)
try {
    if ($archive.Entries.Count -ne 1 -or $archive.Entries[0].FullName -cne "$prefix-portable/autohttps.exe") {
        throw '便携包目录或文件数量不符。'
    }
    $content = $archive.Entries[0].Open()
    try {
        if ((Get-FileHash -InputStream $content).Hash -ne (Get-FileHash -LiteralPath $source).Hash) {
            throw '便携包内程序摘要不符。'
        }
    } finally { $content.Dispose() }
} finally { $archive.Dispose() }

if ($IncludeInstaller) {
    # 本地预览用 NSIS。保留 Cargo 原始程序，并校验安装包里的实际字节。
    Push-Location -LiteralPath "$root/crates/desktop"
    try {
        node "$root/frontend/node_modules/@tauri-apps/cli/tauri.js" bundle --ci --bundles nsis --no-binary-patching --no-sign
        if ($LASTEXITCODE -ne 0) { throw 'NSIS 封装失败。' }
    } finally { Pop-Location }
    $setup = Join-Path $release "bundle/nsis/$($config.productName)_$($Version)_x64-setup.exe"
    Assert-Application $setup $false
    Assert-SameBytes $original $exe
    $installer = Join-Path $dest "$prefix-setup.exe"
    Copy-Item -LiteralPath $setup -Destination $installer
    Assert-SameBytes $setup $installer
    $temp = [IO.Directory]::CreateTempSubdirectory('autohttps-verify-').FullName
    $embedded = Join-Path $temp 'desktop.exe'
    try {
        & 7z.exe e -y "-o$temp" $installer 'desktop.exe' | Out-Null
        if ($LASTEXITCODE -ne 0) { throw '无法提取安装包中的程序。' }
        Assert-SameBytes $exe $embedded
        Assert-Application $embedded $false
    } finally {
        [IO.File]::Delete($embedded)
        [IO.Directory]::Delete($temp)
    }
}
Write-Host "已核对 $prefix 程序与封装内的 SHA-256"
