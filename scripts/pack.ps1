param([string]$ReleaseTag)

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$extDir = Join-Path $repoRoot 'extension'
$distDir = Join-Path $repoRoot 'dist'
$manifestPath = Join-Path $extDir 'manifest.json'

if (-not (Test-Path $manifestPath)) {
  throw "Manifest not found: $manifestPath"
}

$manifest = Get-Content -Raw -Path $manifestPath -Encoding UTF8 | ConvertFrom-Json
$version = $manifest.version
if (-not $version) {
  throw 'Manifest version is empty.'
}
$packageVersion = (Get-Content -Raw -LiteralPath (Join-Path $repoRoot 'package.json') -Encoding UTF8 | ConvertFrom-Json).version
if ($packageVersion -cne $version) {
  throw "package.json version $packageVersion does not match manifest version $version."
}
if ($PSBoundParameters.ContainsKey('ReleaseTag') -and $ReleaseTag -cne "v$version") {
  throw "Release tag $ReleaseTag does not match version v$version."
}

$jsFiles = @(
  if ($manifest.background.service_worker) { Join-Path $extDir $manifest.background.service_worker }
  $manifest.content_scripts | ForEach-Object { $_.js } | ForEach-Object { Join-Path $extDir $_ }
  Join-Path $repoRoot 'scripts\build-userscript.mjs'
)
foreach ($file in $jsFiles) {
  & node --check $file
  if ($LASTEXITCODE -ne 0) {
    throw "Syntax check failed: $file"
  }
}

New-Item -ItemType Directory -Force -Path $distDir | Out-Null

& node (Join-Path $repoRoot 'scripts\build-userscript.mjs')
if ($LASTEXITCODE -ne 0) {
  throw 'Failed to build userscript.'
}
$userscriptPath = Join-Path $distDir "100bcards-draw-helper-v$version.user.js"
& node --check $userscriptPath
if ($LASTEXITCODE -ne 0) {
  throw "Syntax check failed: $userscriptPath"
}

$zipPath = Join-Path $distDir "100bcards-draw-helper-v$version.zip"
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$zipStream = [System.IO.File]::Create($zipPath)
try {
  $zip = [System.IO.Compression.ZipArchive]::new($zipStream, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    foreach ($file in (Get-ChildItem -LiteralPath $extDir -Recurse -File)) {
      # ZIP 路径使用正斜杠，避免 Chrome 在 Windows 上解包时误处理子目录。
      $entryName = $file.FullName.Substring($extDir.Length + 1).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $zip, $file.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal
      ) | Out-Null
    }
  } finally {
    $zip.Dispose()
  }
} finally {
  $zipStream.Dispose()
}

$zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
try {
  if (-not $zip.GetEntry('manifest.json')) {
    throw "Archive root is missing manifest.json: $zipPath"
  }
} finally {
  $zip.Dispose()
}

$storeZipPath = Join-Path $distDir "100bcards-draw-helper-v$version-chrome-web-store.zip"
Copy-Item -LiteralPath $zipPath -Destination $storeZipPath -Force
$manifest.PSObject.Properties.Remove('key')
$storeManifest = $manifest | ConvertTo-Json -Depth 20

$storeZip = [System.IO.Compression.ZipFile]::Open($storeZipPath, [System.IO.Compression.ZipArchiveMode]::Update)
try {
  $storeZip.GetEntry('manifest.json').Delete()
  $entry = $storeZip.CreateEntry('manifest.json', [System.IO.Compression.CompressionLevel]::Optimal)
  $writer = [System.IO.StreamWriter]::new($entry.Open(), [System.Text.UTF8Encoding]::new($false))
  try {
    $writer.Write($storeManifest)
  } finally {
    $writer.Dispose()
  }
} finally {
  $storeZip.Dispose()
}

Write-Output "Packed v${version}:"
Get-Item -LiteralPath $zipPath,$storeZipPath,$userscriptPath | Select-Object Name, Length
