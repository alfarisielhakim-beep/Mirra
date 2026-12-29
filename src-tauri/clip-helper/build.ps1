# Rebuilds clip-helper.jar. Needs any Java 8+ runtime. ecj and r8 come from Maven.
param([string]$Tools = "D:\dev-tools\android-build")
$ErrorActionPreference = "Stop"
$out = Join-Path ([IO.Path]::GetTempPath()) "mirra-clip-helper"
New-Item -ItemType Directory -Force $out | Out-Null

java -jar "$Tools\ecj-3.26.0.jar" -source 1.8 -target 1.8 -proc:none -d $out "$PSScriptRoot\ClipImage.java"
if ($LASTEXITCODE -ne 0) { throw "ecj failed" }
java -cp "$Tools\r8-3.3.75.jar" com.android.tools.r8.D8 --release --min-api 24 --output "$PSScriptRoot\clip-helper.jar" "$out\ClipImage.class"
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }
Remove-Item $out -Recurse -Force
