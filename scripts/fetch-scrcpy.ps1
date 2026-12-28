$ErrorActionPreference = "Stop"

# Mirra depends on the flags and output format of this release. Update both values together.
$Version = "v5.1"
$Sha256 = "c605b06a5875f54dcceecc499dcee0eca0e3102ecfacf738660c12dbcbdc78d4"

$Root = Split-Path $PSScriptRoot -Parent
$TargetDir = Join-Path $Root "src-tauri\resources\scrcpy"
$TempDir = Join-Path $Root ".tmp-scrcpy"

if ((Test-Path (Join-Path $TargetDir "scrcpy.exe")) -and (Test-Path (Join-Path $TargetDir "adb.exe"))) {
    Write-Host "scrcpy and adb already present in $TargetDir"
    exit 0
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ZipName = "scrcpy-win64-$Version.zip"
$ZipPath = Join-Path $TempDir $ZipName

New-Item -ItemType Directory -Force -Path $TempDir | Out-Null
try {
    Write-Host "Downloading $ZipName..."
    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/Genymobile/scrcpy/releases/download/$Version/$ZipName" -OutFile $ZipPath

    $Actual = (Get-FileHash $ZipPath -Algorithm SHA256).Hash
    if ($Actual -ne $Sha256) {
        throw "Checksum mismatch for ${ZipName}: expected $Sha256, got $Actual"
    }

    Write-Host "Extracting to $TargetDir..."
    Expand-Archive -Path $ZipPath -DestinationPath $TempDir -Force

    $ExtractedRoot = Get-ChildItem -Path $TempDir -Directory | Select-Object -First 1
    if (-not $ExtractedRoot) {
        throw "Unexpected archive layout in $ZipName"
    }

    New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
    Copy-Item -Path (Join-Path $ExtractedRoot.FullName "*") -Destination $TargetDir -Recurse -Force

    # scrcpy uses scrcpy.png as its window icon, so this gives mirror windows the Mirra icon.
    Copy-Item -Path (Join-Path $Root "src-tauri\icons\icon.png") -Destination (Join-Path $TargetDir "scrcpy.png") -Force
}
finally {
    Remove-Item -Path $TempDir -Recurse -Force
}
Write-Host "Done! Bundled scrcpy $Version into $TargetDir"
