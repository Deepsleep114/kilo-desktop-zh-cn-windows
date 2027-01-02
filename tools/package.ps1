$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
function Get-InstallerDigest([string]$Path) {
    $hash = [Security.Cryptography.SHA256]::Create()
    $file = [IO.File]::OpenRead((Resolve-Path -LiteralPath $Path).Path)
    try { return [BitConverter]::ToString($hash.ComputeHash($file)).Replace('-', '').ToLowerInvariant() }
    finally { $file.Dispose(); $hash.Dispose() }
}
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$raw = & node.exe tools/release.cjs
if ($LASTEXITCODE -ne 0) { throw 'Run npm run build for this release before packaging.' }
$plan = $raw | ConvertFrom-Json
$buildName = $plan.stage
if ($buildName -notmatch '^build-[A-Za-z0-9]{6}$' -or $plan.dest -notmatch '^dist[\\/]r[1-9][0-9]*$' -or $plan.filename -notmatch '^Kilo-Desktop-Multilingual-[0-9.]+-r[0-9]+-win-x64-Setup\.exe$') { throw 'Invalid package plan.' }
$build = (Resolve-Path -LiteralPath ".cache\$buildName").Path
$payload = Join-Path $build 'payload'
$zip = Join-Path $build 'payload.zip'
function Confirm-InstallerPayload([string]$ArchivePath, [string]$PayloadPath) {
    $pending = @{}
    foreach ($file in Get-ChildItem -LiteralPath $PayloadPath -File -Recurse -Force) {
        $name = $file.FullName.Substring($PayloadPath.Length + 1).Replace('\','/')
        $pending[$name] = $file.FullName
    }
    $readBack = [IO.Compression.ZipFile]::OpenRead($ArchivePath)
    try {
        foreach ($entry in $readBack.Entries) {
            $name = $entry.FullName
            if (-not $pending.ContainsKey($name)) { throw "Unexpected or duplicate ZIP entry: $name" }
            $sha = [Security.Cryptography.SHA256]::Create()
            try {
                $data = $entry.Open()
                try { $digest = [BitConverter]::ToString($sha.ComputeHash($data)).Replace('-', '').ToLowerInvariant() }
                finally { $data.Dispose() }
            } finally { $sha.Dispose() }
            if ($digest -ne (Get-InstallerDigest $pending[$name])) { throw "Stale ZIP content: $name" }
            $pending.Remove($name)
        }
        if ($pending.Count -ne 0) { throw 'Incomplete payload.zip. Rebuild before packaging.' }
    } finally { $readBack.Dispose() }
}
if (Test-Path -LiteralPath $zip) {
    Confirm-InstallerPayload $zip $payload
} else {
    # Never remove a partial archive owned by another packaging process.
    $part = $zip + "." + [Guid]::NewGuid().ToString("N") + ".part"
    $stream = [IO.File]::Open($part, [IO.FileMode]::CreateNew)
    try {
        try {
            $archive = New-Object System.IO.Compression.ZipArchive($stream,[IO.Compression.ZipArchiveMode]::Create)
            try {
                foreach ($file in Get-ChildItem -LiteralPath $payload -Recurse -File | Sort-Object FullName) {
                    $name = $file.FullName.Substring($payload.Length + 1).Replace('\','/')
                    if ($name -notmatch '^(runtime/|app\.delta$|copy\.tsv$|archive\.tsv$|runtime\.tsv$)' -or $name -match '\.asar|(^|/)resources/|(^|/)\.env') { throw "Unexpected file: $name" }
                    $entry = $archive.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
                    $entry.LastWriteTime = [DateTimeOffset]::Parse('2026-12-18T00:00:00+00:00')
                    $inputStream = $file.OpenRead()
                    try {
                        $outputStream = $entry.Open()
                        try { $inputStream.CopyTo($outputStream) }
                        finally { $outputStream.Dispose() }
                    } finally { $inputStream.Dispose() }
                }
            } finally { $archive.Dispose() }
        } finally { $stream.Dispose() }
        Confirm-InstallerPayload $part $payload
        [IO.File]::Move($part, $zip)
    } finally {
        if ([IO.File]::Exists($part)) { [IO.File]::Delete($part) }
    }
}
$hash = Get-InstallerDigest $zip
$manifest = Join-Path $build 'BuildInfo.cs'
Set-Content -LiteralPath $manifest -Encoding Ascii -Value ('namespace KiloIntl { internal static class BuildInfo { internal const string ZipHash = "'+$hash+'"; } }')
$out = Join-Path $plan.dest $plan.filename
$sums = Join-Path $plan.dest 'SHA256SUMS.txt'
New-Item -ItemType Directory -Force -Path $plan.dest | Out-Null
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /optimize+ /platform:x64 /codepage:65001 /win32manifest:installer\app.manifest "/out:$out" "/resource:$zip,payload.zip" /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.Core.dll /reference:Microsoft.CSharp.dll /resource:installer\strings.txt,strings.txt installer\Strings.cs installer\Shortcuts.cs installer\Program.cs installer\Engine.cs installer\Window.cs $manifest
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
$sum = Get-InstallerDigest $out
Set-Content -LiteralPath $sums -Encoding Ascii -Value "$sum  $([IO.Path]::GetFileName($out))"
Get-Content -LiteralPath $sums
