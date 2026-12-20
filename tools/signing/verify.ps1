#Requires -Version 7.2
param(
    [Parameter(Mandatory)][string]$File,
    [Parameter(Mandatory)][string]$Version
)

$ErrorActionPreference = 'Stop'
$path = (Resolve-Path -LiteralPath $File).Path
$key = Join-Path $PSScriptRoot 'autohttps.pub'
if ($IsWindows) {
    # 固定官方 Windows x64 版本并校验压缩包和缓存中的程序。
    $cache = Join-Path $PSScriptRoot '../../.cache/minisign'
    $verifier = Join-Path $cache 'minisign.exe'
    if (!(Test-Path -LiteralPath $verifier)) {
        New-Item -ItemType Directory -Path $cache -Force | Out-Null
        $zip = Join-Path $cache 'minisign-2.0.1-win64.zip'
        Invoke-WebRequest 'https://github.com/jedisct1/minisign/releases/download/2.0.1/minisign-2.0.1-win64.zip' -OutFile $zip
        if ((Get-FileHash -LiteralPath $zip).Hash -ne 'c96dba875b7b8ad9c0e5f1341182ee1854f03f8b0315dfd7faa39a9770297bf9') {
            throw 'Minisign 下载包摘要不符。'
        }
        $archive = [IO.Compression.ZipFile]::OpenRead($zip)
        try {
            $entry = $archive.GetEntry('minisign-win64/x86_64/minisign.exe')
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $verifier)
        } finally { $archive.Dispose() }
    }
    if ((Get-FileHash -LiteralPath $verifier).Hash -ne '6a77aa1044fcb96f507263baeca5e895193e41608de759ef8e8f7e6d210bf438') {
        throw 'Minisign 程序摘要不符。'
    }
} else {
    $verifier = (Get-Command minisign -CommandType Application | Select-Object -First 1).Source
}

# Tauri 的 .sig 是 Base64 编码的 minisign 签名。只信任独立验签器返回的受签名保护的注释。
$decoded = [Convert]::FromBase64String([IO.File]::ReadAllText("$path.sig"))
$temp = [IO.Path]::GetTempFileName()
try {
    [IO.File]::WriteAllBytes($temp, $decoded)
    $comment = & $verifier -V -Q -m $path -p $key -x $temp
    if ($LASTEXITCODE -ne 0) { throw "签名无效 $path" }
    $fields = $comment -split '\t'
    $versions = @($fields | Where-Object { $_ -clike 'version:*' })
    if ($versions.Count -ne 1 -or $versions[0] -cne "version:$Version") {
        throw "签名版本与 $Version 不一致 $path"
    }
    $names = @($fields | Where-Object { $_ -clike 'file:*' })
    if ($names.Count -ne 1 -or $names[0] -cne "file:$([IO.Path]::GetFileName($path))") {
        throw "签名绑定的文件名不一致 $path"
    }
    Write-Host "已验签 v$Version $([IO.Path]::GetFileName($path))"
} finally { [IO.File]::Delete($temp) }
