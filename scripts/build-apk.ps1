<#
.SYNOPSIS
  Builds the Sukoon preview APK (release mode, debug-signed) for arm64-v8a and x86_64, or with
  -Bundle the Play Store AAB (all phone architectures, signed with your upload key), or with
  -Release the official APK for GitHub (signed with the same key).

.DESCRIPTION
  1. Checks .env has the two public Supabase values (they are baked into the JS bundle at build time),
     and prints whether EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is set (Google sign-in on or off; never the value).
  2. Runs `expo prebuild -p android --clean` when /android is missing, or when -Prebuild is given.
  3. Runs Gradle `assembleRelease` with the JDK 17 / Android SDK / Gradle cache from the shared tools folder.
  4. Checks the Supabase host is inside the built bundle (prints found / not found, never the value).
  5. Copies the APK to releases\Sukoon-stage1-preview.apk and writes a .sha256 next to it.

  Windows note: the native C++ build writes object files under paths longer than 260 characters,
  which the ninja bundled with CMake 3.22.1 (1.10) cannot open. This script points Gradle at a newer
  CMake from the SDK (its ninja 1.12+ understands long paths; Windows "LongPathsEnabled" must be on)
  through android\local.properties. Install one with: sdkmanager "cmake;3.31.6"

  Release mode embeds the JS bundle, so no Metro server is needed to run the APK.
  Debug signing is fine for the preview APK, which is not a store build.

  With -Bundle it builds releases\Sukoon-<version>.aab for Google Play instead. That needs your upload
  key (make it once with scripts\make-upload-key.ps1): the script reads its file and passwords from
  %USERPROFILE%\.sukoon\upload-signing.properties and hands them to Gradle for this build only. It
  refuses to make a store bundle without them, so a debug-signed bundle can never be uploaded.

  With -Release it builds releases\Sukoon-<version>.apk, signed with the same key in the same way.
  Afterwards it checks the signature and stops if it is Android's debug key: that key is
  public, so anyone could sign an "update" to an app that uses it.

.PARAMETER Prebuild
  Regenerate the /android folder (expo prebuild --clean) even if it already exists. Needed after
  changing app.json (package name, version, permissions, plugins).

.PARAMETER Bundle
  Build the signed Play Store AAB instead of the preview APK.

.PARAMETER Release
  Build the official APK, signed with your upload key, instead of the preview APK.

.PARAMETER Tools
  Folder that holds java\jdk-*, android-sdk and gradle-cache. Defaults to $env:SUKOON_TOOLS,
  then to C:\D\sukoon\.tools.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
#>
param(
  [switch]$Prebuild,
  [switch]$Bundle,
  [switch]$Release,
  [string]$Tools = $(if ($env:SUKOON_TOOLS) { $env:SUKOON_TOOLS } else { 'C:\D\sukoon\.tools' })
)

$ErrorActionPreference = 'Stop'
if ($Bundle -and $Release) { throw 'Choose -Bundle (Google Play) or -Release (GitHub), not both.' }
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$apkName = 'Sukoon-stage1-preview.apk'
$version = (Get-Content -LiteralPath (Join-Path $root 'app.json') -Raw | ConvertFrom-Json).expo.version
$architectures = 'arm64-v8a,x86_64' # arm64 for phones, x86_64 for the emulator
$started = Get-Date

# Toolchain
$jdk = Get-ChildItem -LiteralPath (Join-Path $Tools 'java') -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $jdk) { throw "JDK 17 not found under $Tools\java" }
$sdk = Join-Path $Tools 'android-sdk'
if (-not (Test-Path -LiteralPath $sdk)) { throw "Android SDK not found at $sdk" }
$env:JAVA_HOME = $jdk.FullName
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:GRADLE_USER_HOME = Join-Path $Tools 'gradle-cache'
$env:PATH = "$($jdk.FullName)\bin;$sdk\platform-tools;$env:PATH"
$env:NODE_ENV = 'production'

# A CMake whose ninja is 1.12 or newer (it can open paths longer than 260 characters), newest first.
$cmakeDir = Get-ChildItem -LiteralPath (Join-Path $sdk 'cmake') -Directory -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -match '^\d+(\.\d+)+$' } |
  Sort-Object { [version]$_.Name } -Descending |
  Where-Object {
    $ninja = Join-Path $_.FullName 'bin\ninja.exe'
    (Test-Path -LiteralPath $ninja) -and ([version]((& $ninja --version) -replace '[^0-9.]', '') -ge [version]'1.12')
  } | Select-Object -First 1
if (-not $cmakeDir) { throw 'No CMake with ninja 1.12+ in the SDK. Run: sdkmanager "cmake;3.31.6"' }

# The long-path-aware ninja only helps when Windows itself allows paths over 260 characters. This is a
# read-only check of the registry; the script never changes system settings.
$longPaths = (Get-ItemProperty -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name 'LongPathsEnabled' -ErrorAction SilentlyContinue).LongPathsEnabled
if ($longPaths -ne 1) {
  throw ('Windows long paths are off (HKLM\SYSTEM\CurrentControlSet\Control\FileSystem\LongPathsEnabled is not 1), ' +
    'and the native build writes file paths over 260 characters, so it would fail partway through. ' +
    'Turn it on once, then restart Windows: in an Administrator PowerShell run ' +
    '"Set-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1" ' +
    '(or enable the Group Policy "Enable Win32 long paths"). This script does not change that setting.')
}

# .env must carry the two public Supabase values; without them the app cannot sign in.
$envFile = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $envFile)) { throw '.env is missing. Copy .env.example to .env and fill in the two Supabase values.' }
$envLines = Get-Content -LiteralPath $envFile
$supabaseUrl = $null
foreach ($name in 'EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY') {
  $line = $envLines | Where-Object { $_ -like "$name=*" } | Select-Object -First 1
  if (-not $line -or $line.Substring($name.Length + 1).Trim().Length -eq 0) { throw ".env has no value for $name" }
  if ($name -eq 'EXPO_PUBLIC_SUPABASE_URL') { $supabaseUrl = $line.Substring($name.Length + 1).Trim().Trim('"').Trim("'") }
}
# Optional: the Web OAuth client id turns on "Continue with Google". Report on/off only, never the value.
$googleName = 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'
$googleLine = $envLines | Where-Object { $_ -like "$googleName=*" } | Select-Object -First 1
if ($googleLine -and $googleLine.Substring($googleName.Length + 1).Trim().Trim('"').Trim("'").Length -gt 0) {
  Write-Host 'Google sign-in: on'
} else {
  Write-Host 'Google sign-in: off (no EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env; email sign-in only)'
}

# A store bundle and an official APK must be signed with the upload key. Its file and passwords live
# outside the repo.
if ($Bundle -or $Release) {
  $signingFile = Join-Path $env:USERPROFILE '.sukoon\upload-signing.properties'
  if (-not (Test-Path -LiteralPath $signingFile)) {
    throw "No upload key set up ($signingFile is missing). Run scripts\make-upload-key.ps1 once first."
  }
  $signing = @{}
  foreach ($line in Get-Content -LiteralPath $signingFile) {
    if ($line -match '^\s*(SUKOON_UPLOAD_[A-Z_]+)\s*=\s*(.*)$') { $signing[$Matches[1]] = $Matches[2].Trim() }
  }
  foreach ($name in 'SUKOON_UPLOAD_STORE_FILE', 'SUKOON_UPLOAD_STORE_PASSWORD', 'SUKOON_UPLOAD_KEY_ALIAS', 'SUKOON_UPLOAD_KEY_PASSWORD') {
    if (-not $signing[$name]) { throw "$signingFile has no value for $name" }
  }
  if (-not (Test-Path -LiteralPath $signing['SUKOON_UPLOAD_STORE_FILE'])) { throw "The upload key file named in $signingFile does not exist." }
  # Gradle reads ORG_GRADLE_PROJECT_<name> as the project property <name>. Set for this build only,
  # so the passwords never appear on a command line.
  foreach ($name in $signing.Keys) { Set-Item -Path "Env:ORG_GRADLE_PROJECT_$name" -Value ($signing[$name] -replace '\\', '/') }
}

Push-Location $root
try {
  if ($Prebuild -or -not (Test-Path -LiteralPath (Join-Path $root 'android'))) {
    Write-Host 'Generating the native Android project (expo prebuild)...'
    $env:CI = '1'
    & npx expo prebuild -p android --clean
    if ($LASTEXITCODE -ne 0) { throw 'expo prebuild failed' }
  }

  # Tell Gradle where the SDK and the long-path-safe CMake are. This file is regenerated, not committed.
  $props = "sdk.dir=$($sdk -replace '\\', '/')`ncmake.dir=$($cmakeDir.FullName -replace '\\', '/')`n"
  [IO.File]::WriteAllText((Join-Path $root 'android\local.properties'), $props, (New-Object Text.UTF8Encoding $false))

  Push-Location (Join-Path $root 'android')
  try {
    if ($Bundle) {
      # Every phone architecture: Google Play hands each phone only the part it needs.
      & .\gradlew.bat bundleRelease '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m' --no-daemon --console=plain
    } else {
      & .\gradlew.bat assembleRelease "-PreactNativeArchitectures=$architectures" '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m' --no-daemon --console=plain
    }
    if ($LASTEXITCODE -ne 0) { throw 'Android build failed' }
  } finally { Pop-Location }

  if ($Bundle) {
    $apk = Join-Path $root 'android\app\build\outputs\bundle\release\app-release.aab'
    $bundleEntry = 'base/assets/index.android.bundle'
    $apkName = "Sukoon-$version.aab"
  } else {
    $apk = Join-Path $root 'android\app\build\outputs\apk\release\app-release.apk'
    $bundleEntry = 'assets/index.android.bundle'
    if ($Release) { $apkName = "Sukoon-$version.apk" }
  }
  if (-not (Test-Path -LiteralPath $apk)) { throw "Gradle finished but $apk does not exist" }

  # The EXPO_PUBLIC_* values are inlined into the JS bundle at build time. Check the host is in there.
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [IO.Compression.ZipFile]::OpenRead($apk)
  try {
    $entry = $zip.GetEntry($bundleEntry)
    if (-not $entry) { throw "The build has no $bundleEntry" }
    $ms = New-Object IO.MemoryStream
    $stream = $entry.Open()
    try { $stream.CopyTo($ms) } finally { $stream.Dispose() }
    $text = [Text.Encoding]::GetEncoding('iso-8859-1').GetString($ms.ToArray())
  } finally { $zip.Dispose() }
  $urlHost = ([Uri]$supabaseUrl).Host
  if ($text.IndexOf($urlHost, [StringComparison]::Ordinal) -lt 0) { throw 'The Supabase host is NOT inside the built bundle. Check .env and rebuild.' }
  Write-Host 'Supabase host found in the built bundle: yes'

  if ($Release) {
    # Never hand out an official APK signed with the debug key, and say which key it was.
    $buildTools = Get-ChildItem -LiteralPath (Join-Path $sdk 'build-tools') -Directory | Sort-Object Name | Select-Object -Last 1
    $certs = & "$($jdk.FullName)\bin\java.exe" -jar (Join-Path $buildTools.FullName 'lib\apksigner.jar') verify --print-certs $apk
    if ($LASTEXITCODE -ne 0) { throw 'The APK signature could not be verified.' }
    if (($certs -join "`n") -match 'CN=Android Debug') {
      throw 'This APK is signed with the public debug key, so it was not kept. Run again with -Prebuild.'
    }
    $certs | Where-Object { $_ -match 'certificate (DN|SHA-1|SHA-256)' } | Write-Host
  }

  $outDir = Join-Path $root 'releases'
  New-Item -ItemType Directory -Force $outDir | Out-Null
  $out = Join-Path $outDir $apkName
  Copy-Item -LiteralPath $apk -Destination $out -Force

  # "<hash>  <filename>" (two spaces, LF, no BOM) so `sha256sum -c` accepts it (run from the releases folder).
  $hash = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLowerInvariant()
  [IO.File]::WriteAllText("$out.sha256", "$hash  $apkName`n", (New-Object Text.UTF8Encoding $false))

  $item = Get-Item -LiteralPath $out
  Write-Host ''
  Write-Host "File:   $($item.FullName)"
  Write-Host ("Size:   {0:N1} MB ({1} bytes)" -f ($item.Length / 1MB), $item.Length)
  Write-Host "SHA256: $hash"
  Write-Host ("Built in {0:N1} minutes" -f ((Get-Date) - $started).TotalMinutes)
} finally { Pop-Location }
