<#
.SYNOPSIS
  Makes your Google Play upload key, once. Run it yourself: it asks for a password that only you know.

.DESCRIPTION
  Creates %USERPROFILE%\.sukoon\upload-key.jks (an RSA 4096 key valid for 30 years, alias "upload")
  with the JDK's keytool, and writes %USERPROFILE%\.sukoon\upload-signing.properties so that
  `scripts\build-apk.ps1 -Bundle` can sign the Play Store bundle. Neither file is in the repo.

  Keep both files safe and back them up somewhere private (not in the repo, not in a chat). Google
  Play App Signing keeps the key that signs the app on phones; this upload key only proves to Play
  that an upload is yours. If it is ever lost, Play Console lets you reset it.

  It never overwrites an existing key.

.PARAMETER Tools
  Folder that holds java\jdk-*. Defaults to $env:SUKOON_TOOLS, then to C:\D\sukoon\.tools.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\make-upload-key.ps1
#>
param(
  [string]$Tools = $(if ($env:SUKOON_TOOLS) { $env:SUKOON_TOOLS } else { 'C:\D\sukoon\.tools' })
)

$ErrorActionPreference = 'Stop'

$jdk = Get-ChildItem -LiteralPath (Join-Path $Tools 'java') -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $jdk) { throw "JDK 17 not found under $Tools\java" }
$keytool = Join-Path $jdk.FullName 'bin\keytool.exe'

$folder = Join-Path $env:USERPROFILE '.sukoon'
$keyFile = Join-Path $folder 'upload-key.jks'
$propsFile = Join-Path $folder 'upload-signing.properties'
if (Test-Path -LiteralPath $keyFile) { throw "$keyFile already exists. Not overwriting your upload key." }
New-Item -ItemType Directory -Force $folder | Out-Null

function Read-Password([string]$prompt) {
  $secure = Read-Host -Prompt $prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

$password = Read-Password 'Choose a password for the upload key (at least 8 characters)'
if ($password.Length -lt 8) { throw 'The password must be at least 8 characters.' }
if ((Read-Password 'Type it again') -ne $password) { throw 'The two passwords are different. Nothing was made.' }
$name = Read-Host -Prompt 'Your name or your organisation, as it should appear in the key (for example: Sukoon)'
if (-not $name.Trim()) { $name = 'Sukoon' }

# keytool reads the password from an environment variable, so it never appears on a command line.
$env:SUKOON_KEY_PASSWORD = $password
try {
  & $keytool -genkeypair -v -storetype PKCS12 -keystore $keyFile -alias upload -keyalg RSA -keysize 4096 -validity 10950 `
    -storepass:env SUKOON_KEY_PASSWORD -keypass:env SUKOON_KEY_PASSWORD -dname "CN=$($name.Trim()), C=IN"
  if ($LASTEXITCODE -ne 0) { throw 'keytool failed; no key was made.' }
} finally {
  Remove-Item Env:SUKOON_KEY_PASSWORD -ErrorAction SilentlyContinue
}

# A PKCS12 key store uses one password for the store and the key.
$props = @(
  "SUKOON_UPLOAD_STORE_FILE=$($keyFile -replace '\\', '/')",
  "SUKOON_UPLOAD_STORE_PASSWORD=$password",
  'SUKOON_UPLOAD_KEY_ALIAS=upload',
  "SUKOON_UPLOAD_KEY_PASSWORD=$password"
) -join "`n"
[IO.File]::WriteAllText($propsFile, "$props`n", (New-Object Text.UTF8Encoding $false))

Write-Host ''
Write-Host "Upload key:      $keyFile"
Write-Host "Signing details: $propsFile"
Write-Host 'Back up both files somewhere private. Then build the store bundle with:'
Write-Host '  powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1 -Bundle -Prebuild'
