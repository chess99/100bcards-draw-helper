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

$jsFiles = @(
  (Join-Path $extDir 'motion-preference.js'),
  (Join-Path $extDir 'draw-helper.js'),
  (Join-Path $repoRoot 'scripts\build-userscript.mjs')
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
Compress-Archive -Path (Join-Path $extDir '*') -DestinationPath $zipPath -Force

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
try {
  $hasRootManifest = $zip.Entries | Where-Object { $_.FullName -eq 'manifest.json' }
  if (-not $hasRootManifest) {
    throw "Archive root is missing manifest.json: $zipPath"
  }
} finally {
  $zip.Dispose()
}

$browserCandidates = @(
  'C:\Program Files\Google\Chrome\Application\chrome.exe',
  'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
)
$browser = $browserCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) {
  throw 'Chrome or Edge executable not found for .crx packaging.'
}

$pemPath = Join-Path $distDir '100bcards-draw-helper.pem'
$crxOutPath = Join-Path $distDir "100bcards-draw-helper-v$version.crx"
$rawCrx = Join-Path $repoRoot 'extension.crx'
$rawPem = Join-Path $repoRoot 'extension.pem'
Remove-Item -Force -ErrorAction SilentlyContinue $rawCrx, $rawPem

$tmpProfile = Join-Path ([IO.Path]::GetTempPath()) ("chrome-pack-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tmpProfile | Out-Null
try {
  $argList = @(
    "--user-data-dir=`"$tmpProfile`"",
    "--pack-extension=`"$extDir`""
  )
  if (Test-Path $pemPath) {
    $argList += "--pack-extension-key=`"$pemPath`""
  }
  $proc = Start-Process -FilePath $browser -ArgumentList $argList -Wait -PassThru
  if ($proc.ExitCode -ne 0) {
    throw "Browser pack exited with code $($proc.ExitCode)"
  }
} finally {
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tmpProfile
}

if (-not (Test-Path $rawCrx)) {
  throw "Expected .crx output not found: $rawCrx"
}
Move-Item -Force $rawCrx $crxOutPath
if (Test-Path $rawPem) {
  Move-Item -Force $rawPem $pemPath
}

Write-Output "Packed v${version}:"
Get-ChildItem -Path $distDir -Filter "*$version*" | Select-Object Name, Length
