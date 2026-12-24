# sukoon-final-build
Sukoon production app

## Run / build / demo

Sukoon is an Android-only Expo (SDK 58) app. Family records stay on the phone, in an encrypted database.
The network is used to sign in (Supabase) and, only if the person allows them, for the smart chat and
prescription reading (Groq, through Sukoon's server) and local weather (Open-Meteo). It is not a doctor
and does not diagnose. Download the official app from the [latest release](https://github.com/SourWIndow246/sukoon-final-build/releases/latest).

### Prerequisites

- Node.js and npm (developed on Node 26 and npm 11).
- JDK 17 and the Android SDK with platform `android-37.0`, build-tools `37.0.0`, NDK
  `27.1.12297006` and CMake `3.31.6` (`sdkmanager "platforms;android-37.0" "build-tools;37.0.0"
  "cmake;3.31.6"`). `scripts/build-apk.ps1` looks for them in a tools folder (`java\jdk-17*`,
  `android-sdk`, `gradle-cache`) given by `-Tools <folder>` or `$env:SUKOON_TOOLS`, and falls back to
  `C:\D\sukoon\.tools`.
- Windows long paths turned on: `HKLM\SYSTEM\CurrentControlSet\Control\FileSystem\LongPathsEnabled`
  must be `1`. The native build writes file paths over 260 characters, and the old ninja that comes
  with CMake 3.22.1 cannot open them; CMake 3.31.6 carries ninja 1.12, which can, but only when
  Windows allows it. The build script checks this and stops with instructions if it is off; it never
  changes the setting. To turn it on once (Administrator PowerShell, then restart Windows):
  `Set-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1`.
- A `.env` file in the repo root (it is gitignored; see `.env.example`) with the two public
  Supabase client values. They are baked into the app when it is built:

  ```
  EXPO_PUBLIC_SUPABASE_URL=...
  EXPO_PUBLIC_SUPABASE_ANON_KEY=...
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...
  ```

  The Google line is optional: it is the Web OAuth client id (public, not a secret). Without it the
  app offers only email sign-in. Setup steps are in `docs/play-store.md`. Never put a server key in
  this file.
- To run the end-to-end flow: the [Maestro](https://maestro.mobile.dev) CLI and an Android emulator
  or phone (see "Demo path" below). Maestro is not installed by this repo.

### Install and test

```
npm install
npm test            # Jest unit tests
npm run typecheck   # tsc --noEmit
```

### Build the APK

```
powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
```

The script generates the native project when `android\` is missing (`-Prebuild` regenerates it),
runs a release Gradle build for `arm64-v8a` (phones) and `x86_64` (emulator), checks that the
Supabase address ended up inside the JS bundle, and writes:

- `releases\Sukoon-stage1-preview.apk`
- `releases\Sukoon-stage1-preview.apk.sha256` (`<hash>  <filename>`, checkable with `sha256sum -c`)

The first build downloads Gradle and the Android dependencies and takes a while. The APK is not
committed (`releases/*.apk` is gitignored); the `.sha256` file is.

For the official APK, signed with the owner's own key, add `-Release`: see `docs/play-store.md`. Without
it the APK is a preview, signed with Android's public debug key, and is only for testing.

### Install on a phone or emulator

With the phone connected and USB debugging on (or an emulator running):

```
adb install -r releases\Sukoon-stage1-preview.apk
```

Or copy the APK to the phone, open it, and allow "Install unknown apps" for your file manager when
Android asks. Check the file first: in the `releases` folder, `sha256sum -c Sukoon-stage1-preview.apk.sha256`
(or `Get-FileHash` on Windows, compared with the hash in the `.sha256` file).

### First launch and the one-time sign-in

1. Choose your language: English, Hindi or Hinglish.
2. Read the disclaimer and tap "I understand".
3. Continue with Google, or choose email, enter yours and tap "Send code". Sukoon emails you a code (6 to 10
   digits, no password). Enter it and tap "Log in".

The session is saved securely on the phone, so this is needed once. Your family's records live in
a database on the phone that belongs to that account (`sukoon-<userId>.db`).

### Demo path

`.maestro/demo-path.yaml` runs the whole demo: add Papa (54), open his page, start a care chat,
answer the eight questions with "Severe" and "Getting worse", see the red result ("Go to hospital
now"), open the full result ("Call 112"), and check that History shows one urgent (red) check-in.

The app has no sign-in bypass, so the flow starts from a signed-in app whose family is empty:
install the APK, sign in once by hand as above, then run:

```
maestro test .maestro/demo-path.yaml
```

Do not clear the app's data between runs (that signs the account out). To run it again, remove Papa
first: on the Family tab tap his leaf, tap "Remove from family", type DELETE and tap "Yes, remove".
