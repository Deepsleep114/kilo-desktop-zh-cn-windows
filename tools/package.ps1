$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$buildName = (Get-Content -LiteralPath '.cache\current.txt' -Raw).Trim()
if ($buildName -notmatch '^build-[A-Za-z0-9]{6}$') { throw 'Invalid stage name.' }
$build = (Resolve-Path -LiteralPath ".cache\$buildName").Path
$payload = Join-Path $build 'payload'
$zip = Join-Path $build 'payload.zip'
if (-not (Test-Path -LiteralPath $zip)) {
    $stream = [IO.File]::Open($zip+'.part',[IO.FileMode]::CreateNew)
    try {
        $archive = New-Object System.IO.Compression.ZipArchive($stream,[IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($file in Get-ChildItem -LiteralPath $payload -Recurse -File | Sort-Object FullName) {
                $name = $file.FullName.Substring($payload.Length + 1).Replace('\','/')
                if ($name -notmatch '^(runtime/|app\.delta$|copy\.tsv$|archive\.tsv$|runtime\.tsv$)' -or $name -match '\.asar|(^|/)resources/|(^|/)\.env') { throw "Unexpected file: $name" }
                $entry = $archive.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
                $entry.LastWriteTime = [DateTimeOffset]::Parse('2026-12-18T00:00:00+00:00')
                $inputStream = $file.OpenRead()
                $outputStream = $entry.Open()
                try { $inputStream.CopyTo($outputStream) }
                finally { $inputStream.Dispose(); $outputStream.Dispose() }
            }
        } finally { $archive.Dispose() }
    } finally { $stream.Dispose() }
    [IO.File]::Move($zip+'.part',$zip)
}
$hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
$manifest = Join-Path $build 'BuildInfo.cs'
Set-Content -LiteralPath $manifest -Encoding Ascii -Value ('namespace KiloZh { internal static class BuildInfo { internal const string ZipHash = "'+$hash+'"; } }')
$out = 'dist\Kilo-Desktop-zh-CN-1.0.3-zh.2-win-x64-Setup.exe'
New-Item -ItemType Directory -Force -Path dist | Out-Null
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /optimize+ /platform:x64 /codepage:65001 /win32manifest:installer\app.manifest "/out:$out" "/resource:$zip,payload.zip" /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.Core.dll /reference:Microsoft.CSharp.dll installer\Shortcuts.cs installer\Program.cs installer\Engine.cs installer\Window.cs $manifest
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
$sum = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath 'dist\SHA256SUMS.txt' -Encoding Ascii -Value "$sum  $([IO.Path]::GetFileName($out))"
Get-Content -LiteralPath 'dist\SHA256SUMS.txt'
