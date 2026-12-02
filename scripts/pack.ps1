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
$tempRoot = (Get-Item -LiteralPath ([IO.Path]::GetTempPath())).FullName.TrimEnd('\')
$packRoot = (New-Item -ItemType Directory -Path (Join-Path $tempRoot ("chrome-pack-" + [Guid]::NewGuid().ToString('N')))).FullName
try {
  # Chrome writes the CRX and any new key next to the extension it packs.
  $stagedExtension = Join-Path $packRoot 'extension'
  Copy-Item -LiteralPath $extDir -Destination $stagedExtension -Recurse
  $tmpProfile = Join-Path $packRoot 'profile'
  $rawCrx = Join-Path $packRoot 'extension.crx'
  $rawPem = Join-Path $packRoot 'extension.pem'

  $argList = @(
    "--user-data-dir=`"$tmpProfile`"",
    "--pack-extension=`"$stagedExtension`""
  )
  if (Test-Path -LiteralPath $pemPath -PathType Leaf) {
    $argList += "--pack-extension-key=`"$pemPath`""
  }
  $proc = Start-Process -FilePath $browser -ArgumentList $argList -Wait -PassThru -WindowStyle Hidden
  if ($proc.ExitCode -ne 0) {
    throw "Browser pack exited with code $($proc.ExitCode)"
  }
  if (-not (Test-Path -LiteralPath $rawCrx -PathType Leaf)) {
    throw "Expected .crx output not found: $rawCrx"
  }
  if (Test-Path -LiteralPath $rawPem -PathType Leaf) {
    [IO.File]::Move($rawPem, $pemPath)
  }
  Move-Item -LiteralPath $rawCrx -Destination $crxOutPath -Force
} finally {
  $created = Get-Item -LiteralPath $packRoot -ErrorAction SilentlyContinue
  if ($created -and $created.FullName -eq $packRoot -and $created.Parent.FullName -eq $tempRoot -and
      -not ($created.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    Remove-Item -LiteralPath $created.FullName -Recurse -Force -ErrorAction SilentlyContinue
  }
}

Write-Output "Packed v${version}:"
Get-ChildItem -Path $distDir -Filter "*$version*" | Select-Object Name, Length
