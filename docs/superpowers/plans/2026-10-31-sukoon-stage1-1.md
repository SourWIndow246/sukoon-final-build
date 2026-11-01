# Sukoon stage 1.1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add easy reading, check-in deletion, weather context, a Home theme icon, prescriptions and a visible Log out to the Sukoon Android demo.

**Architecture:** Each feature extends an existing seam: the theme context (text scale), the settings table (switches), new SQLite migrations (weather column, prescriptions table), `CareContext` (weather, latest prescription) and the PDF builder. Native additions are `expo-location` and `expo-image-picker`.

**Tech Stack:** Expo SDK 58, React Native 0.88, Expo Router, expo-sqlite (SQLCipher), Jest + @testing-library/react-native, TypeScript strict.

**Spec:** `docs/superpowers/specs/2026-10-31-sukoon-stage1-1-design.md` (and the base spec `docs/superpowers/specs/2026-10-29-sukoon-app-design.md`).

## Global Constraints

- Every colour, size, radius and duration comes from `src/theme/tokens.ts`; `tests/ui/kit.test.tsx` enforces it.
- Every touch target is at least `tokens.touch` (48 dp); 56 dp (`tokens.touch + tokens.space[1]`) for buttons while easy reading is on.
- All copy goes through `Text`; plain English, short sentences; screen-reader labels on every control.
- Never add migrations by editing a shipped entry in `src/db/migrations.ts`; append new entries only.
- No dose, drug or disease advice anywhere (the user's "drop that" rule).
- Nothing leaves the phone except sign-in and the Open-Meteo request (coordinates rounded to 2 decimals).
- TDD: a failing test first for every behaviour; `npm test` and `npm run typecheck` clean before each commit.
- Do NOT run adb, the emulator or the APK build; the controller does the device check.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Weather on a phone with no internet, a slow network, or location permission revoked after the switch was turned on: the chat must open within ~5 s without weather, never hang or crash. (Task 4 tests: fetch rejects, fetch never resolves → `null` after timeout, permission `denied` → `null`.)
2. A check-in resumed after the app closed must replay to the same turn when it had weather. (Task 5 test: resume with stored weather equals the original last turn.)
3. The typed word: `" delete "`, `"Delete"` enable deletion; `"DELET"`, `"DELETE!"`, empty do not; deleting the last row the filter shows leaves the "none yet" card, not a crash. (Task 3 tests.)
4. Easy reading on a 360 dp-wide phone: tab-bar labels and two-up face tiles still fit, Devanagari keeps its taller line height. (Task 1 tests: scaled sizes and the Devanagari line height rule; tab label `numberOfLines={1}` + `adjustsFontSizeToFit` stays.)
5. Removing a member who has prescription photos deletes those files; cancelling the photo picker or refusing camera permission leaves the form usable. (Task 6/7 tests.)

---

### Task 1: Easy reading mode

**Files:**
- Modify: `src/theme/ThemeProvider.tsx`, `src/theme/ThemeSync.tsx`, `src/ui/Text.tsx`, `src/ui/Button.tsx`, `src/db/settings.ts`, `src/settings/SettingsScreen.tsx`, `src/settings/settingsCopy.ts`
- Create: `src/settings/SwitchRow.tsx`, `src/settings/EasyReadingSection.tsx`
- Test: `tests/theme/easyReading.test.tsx`, `tests/settings/easyReading.test.tsx`

**Interfaces:**
- Produces: `Theme.easyReading: boolean`, `Theme.setEasyReading(on: boolean): void` (calls `onEasyReadingChange`), `Theme.restoreEasyReading(on: boolean): void`; `ThemeProvider` prop `onEasyReadingChange?: (on: boolean) => void`; `SettingKey` gains `'easyReading' | 'weather'` (values `'on' | 'off'`); `SwitchRow({ label, hint?, value, onToggle, testID })` — a `Pressable` with `accessibilityRole="switch"`, `accessibilityState={{ checked: value }}`, drawing a non-interactive `Switch` like `PlanSection` does.

- [ ] **Step 1: Write the failing tests**
  - `tests/theme/easyReading.test.tsx`:
    - `it('scales every text style by tokens.type.scale.extraLarge when easy reading is on')`: render a probe under `ThemeProvider`, call `setEasyReading(true)`; expect `t.body.fontSize` to be `Math.round(17 * 1.3)` (22) and `t.h1.fontSize` 36, line heights scaled and rounded the same way; `t.family` unchanged.
    - `it('restoreEasyReading does not call onEasyReadingChange; setEasyReading does')`.
    - `it('Text body uses the semibold face when easy reading is on')`.
    - `it('keeps the Devanagari line height at least 1.5 × the scaled size')`: Hindi body text, easy on → `lineHeight >= Math.round(22 * 1.5)`.
    - `it('Button is at least tokens.touch + tokens.space[1] tall when easy reading is on')`.
  - `tests/settings/easyReading.test.tsx`:
    - `it('shows an "Easy reading" switch, off by default')`: `getByRole('switch', { name: 'Easy reading' })` with `checked: false`.
    - `it('turning it on saves easyReading=on and enlarges text at once')`.
    - `it('ThemeSync restores a saved easyReading=on')`.
    - `it('a failed save leaves it off and shows SAVE_FAILED')`.
- [ ] **Step 2: Run** `npx jest tests/theme/easyReading.test.tsx tests/settings/easyReading.test.tsx` — expect FAIL.
- [ ] **Step 3: Implement.** Scaling lives in `ThemeProvider`'s memo (scale `fontSize` and `lineHeight` of `h1, h2, body, bodyStrong, caption`, `Math.round`). Copy: `EASY_READING = 'Easy reading'`, `EASY_READING_HINT = 'Bigger, bolder text that is easier to read.'`. Section placed directly after Appearance. `ThemeSync` restores `easyReading` alongside `appearance` (missing or unknown value → off).
- [ ] **Step 4: Run** the two files, then `npm test` and `npm run typecheck` — expect PASS.
- [ ] **Step 5: Commit** `feat: easy reading mode for bigger, bolder text`.

### Task 2: Home theme icon and Log out at the top of Settings

**Files:**
- Create: `src/theme/useSaveAppearance.ts`, `src/home/ThemeToggle.tsx`
- Modify: `src/settings/AppearanceSection.tsx` (use the hook), `app/(tabs)/home.tsx` (put the toggle at the right of the wordmark row), `src/settings/settingsCopy.ts`, `src/settings/SettingsScreen.tsx` (SignOutSection first), `src/settings/SignOutSection.tsx` (LogOut icon)
- Test: `tests/home/themeToggle.test.tsx`; update existing sign-out tests to the new words

**Interfaces:**
- Produces: `useSaveAppearance(): (mode: ThemeMode) => Promise<boolean>` — saves `appearance`, then `setMode`; on a failed save shows `SAVE_FAILED` and resolves false.

- [ ] **Step 1: Write the failing tests**
  - `it('in dark mode shows a sun button named "Switch to light mode"; pressing it saves appearance=light and the theme becomes light')`.
  - `it('in light mode shows a moon button named "Switch to dark mode"')`.
  - `it('with the phone setting showing dark, pressing it saves light')` (resolved mode decides).
  - `it('the button is at least tokens.touch square')`.
  - Settings: `it('Log out is the first section')` (first button in the screen named "Log out"); copy: `SIGN_OUT = 'Log out'`, `SIGN_OUT_QUESTION = "Log out of Sukoon? Your family's data stays on this phone."`, `SIGN_OUT_YES = 'Yes, log out'`, `SIGN_OUT_NO = 'No, stay logged in'`, `SIGN_OUT_FAILED = "Couldn't log out. Please try again."`.
- [ ] **Step 2: Run** them — expect FAIL.
- [ ] **Step 3: Implement** with lucide `Sun`/`Moon`/`LogOut` icons; keep constant names, change only their text.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS (fix existing tests that assert "Sign out" text).
- [ ] **Step 5: Commit** `feat: light/dark switch on Home; Log out at the top of Settings`.

### Task 3: Delete a check-in from History

**Files:**
- Modify: `src/db/checkins.ts`, `src/history/HistoryRow.tsx`, `src/history/HistoryScreen.tsx`, `src/history/historyCopy.ts`
- Create: `src/history/DeleteCheckinSheet.tsx`
- Test: `tests/db/deleteCheckin.test.ts`, `tests/history/deleteCheckin.test.tsx`

**Interfaces:**
- Produces: `deleteCheckin(db: Db, id: string): Promise<void>` (messages then the check-in, in one `db.tx`); `isDeleteWord(typed: string): boolean` (exported from `DeleteCheckinSheet.tsx`: `typed.trim().toUpperCase() === 'DELETE'`); `HistoryRow` prop `onLongPress: () => void`.

- [ ] **Step 1: Write the failing tests**
  - db: `it('deletes the check-in and only its messages')` (another check-in's messages stay).
  - `it.each([['DELETE', true], [' delete ', true], ['Delete', true], ['DELET', false], ['DELETE!', false], ['', false]])('isDeleteWord(%j) is %s')`.
  - screen: `it('long-pressing a row opens the sheet; "Delete for ever" is disabled until DELETE is typed')`; `it('typing DELETE and confirming removes the row and shows "Check-in deleted"')`; `it('Cancel leaves the row')`; `it('a failed delete shows the error inside the sheet')`; `it('deleting the only row shows the none-yet card')`; `it('the row offers a "Delete" accessibility action that opens the same sheet')`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Copy: `DELETE_TITLE = 'Delete this check-in for ever?'`, `DELETE_EXPLAIN = 'This removes the check-in and its whole conversation from this phone. It cannot be undone. Type DELETE to confirm.'`, `DELETE_FIELD = 'Type DELETE'`, `DELETE_YES = 'Delete for ever'`, `DELETE_NO = 'Cancel'`, `DELETED_TOAST = 'Check-in deleted'`, `DELETE_FAILED = 'Could not delete it. Please try again.'`. The sheet uses `Sheet`, `TextField`, a `danger` Button disabled until `isDeleteWord`. After deleting, `reload()` the list.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: long-press a check-in in History to delete it, typing DELETE to confirm`.

### Task 4: Weather data and the Settings switch

**Files:**
- Run: `npx expo install expo-location`
- Modify: `app.json` (plugin `["expo-location", { "locationWhenInUsePermission": "Sukoon uses your approximate location to check the local weather.", "isAndroidBackgroundLocationEnabled": false }]`; `android.blockedPermissions: ["android.permission.ACCESS_FINE_LOCATION"]`), `src/settings/SettingsScreen.tsx`, `src/settings/settingsCopy.ts`
- Create: `src/weather/weather.ts`, `src/weather/location.ts`, `src/settings/WeatherSection.tsx`
- Test: `tests/weather/weather.test.ts`, `tests/settings/weatherSection.test.tsx`

**Interfaces:**
- Produces (in `src/weather/weather.ts`):
  - `type Weather = { tempC: number; feelsLikeC: number; humidity: number; at: string }`
  - `HOT_FEELS_LIKE_C = 38`, `COLD_C = 10`; `isHot(w: Weather): boolean` (`feelsLikeC >= 38`), `isCold(w: Weather): boolean` (`tempC <= 10`)
  - `weatherUrl(lat: number, lon: number): string` — `https://api.open-meteo.com/v1/forecast?latitude=<2dp>&longitude=<2dp>&current=temperature_2m,apparent_temperature,relative_humidity_2m&timezone=auto`
  - `fetchWeather(lat, lon, fetchFn: typeof fetch = fetch, timeoutMs = 5000): Promise<Weather | null>` — never throws; `null` on non-OK, bad JSON, missing numbers, or timeout; values rounded to whole numbers.
  - `currentWeather(db: Db, deps?: { position: () => Promise<{ lat: number; lon: number } | null>; fetchFn?: typeof fetch }): Promise<Weather | null>` — `null` unless setting `weather` is `'on'`; never throws.
- Produces (in `src/weather/location.ts`): `approximatePosition(): Promise<{ lat; lon } | null>` (permission must already be granted — `getForegroundPermissionsAsync`, never prompts here; `getLastKnownPositionAsync` then `getCurrentPositionAsync({ accuracy: Accuracy.Lowest })`; `null` on anything else); `askForLocation(): Promise<boolean>` (`requestForegroundPermissionsAsync`).

- [ ] **Step 1: Write the failing tests**
  - `it('rounds the coordinates to 2 decimals in the URL')`: `weatherUrl(28.61394, 77.20902)` contains `latitude=28.61&longitude=77.21`.
  - `it('reads current temperature, feels-like and humidity')` from a sample Open-Meteo body.
  - `it.each(['fetch rejects', 'status 500', 'body without current', 'never resolves'])('returns null when %s')` (use fake timers for the timeout).
  - `it('currentWeather is null when the setting is off, without asking for a position')`; `it('is null when position is null')`; `it('is the fetched weather when on')`.
  - `it.each([[38, true], [37, false]])('isHot at feels-like %d is %s')`; `it.each([[10, true], [11, false]])('isCold at %d is %s')`.
  - Settings: `it('shows "Use local weather", off by default')`; `it('turning it on asks for location and saves weather=on when allowed')`; `it('when location is refused it stays off and shows LOCATION_REFUSED')`; `it('turning it off saves weather=off without asking')`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Copy: `WEATHER = 'Use local weather'`, `WEATHER_HINT = "Sukoon checks your area's weather when a chat starts. Only an approximate location is used."`, `LOCATION_REFUSED = "Location is off for Sukoon. You can allow it in your phone's settings."`. Mock `expo-location` in tests with `jest.mock`.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: optional local weather from approximate location`.

### Task 5: Weather in the check-in, the engine, the result and the PDF

**Files:**
- Modify: `src/db/migrations.ts` (append `['ALTER TABLE checkins ADD COLUMN weather TEXT']`), `src/db/checkins.ts`, `src/engine/CareEngine.ts`, `src/engine/PracticeEngine.ts`, `src/domain/careCopy.ts`, `src/chat/careSession.ts`, `src/result/*` (result screen weather line), `src/export/pdf.ts`, `src/export/exportMemberReport.ts`
- Test: `tests/db/checkins.test.ts`, `tests/engine/practice.test.ts`, `tests/chat/careSession.test.ts`, `tests/export/pdf.test.ts`, the result screen test

**Interfaces:**
- Consumes: `Weather`, `isHot`, `isCold`, `currentWeather` (Task 4).
- Produces: `Checkin.weather: Weather | null`; `startCheckin(db, memberId, practice, deps?, weather?: Weather | null)`; `CareContext.weather?: Weather`; `weatherLine(w: Weather, lang: Lang): string` and `heatTip(lang)`, `coldTip(lang)` in `careCopy.ts`; `ReportCheckin.weather?: Weather`; `beginCheckin(db, member, engine, startLanguage, weather: Weather | null = null)`.

- [ ] **Step 1: Write the failing tests**
  - db: `it('stores and reads back the weather; old rows read null')`; migrations test: user_version is now 2.
  - engine: `it('the opening mentions the weather when there is some')` (contains `weatherLine(w, lang)`); `it.each([1, 2])('hot weather with intake option %d and otherwise mild answers ends yellow, not green')`; `it('hot weather with "All as usual" stays green')`; `it('a green result in hot weather starts doNow with heatTip; a cold one with coldTip')`; `it('a red result gets no weather tip')`; `it('no weather: results are exactly as before')`.
  - session: `it('beginCheckin stores the weather it is given')`; `it('resumeCheckin passes the stored weather, so the replay ends on the same turn')`.
  - pdf: `it('shows the weather line for a check-in that had weather')`, escaped.
  - result screen: `it('shows the weather the check-in was made in')`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Copy (English / Hinglish / Hindi, chosen by `lang`): `weatherLine` → "Weather near you now: 41°C, feels like 44°C." / "Aapke yahan abhi mausam: 41°C, mehsoos 44°C." / "आपके यहाँ अभी मौसम: 41°C, महसूस 44°C।"; `heatTip` → "It is very hot today: keep drinking water and stay in the shade." / "Aaj bahut garmi hai: paani peete rahein aur chhaon mein rahein." / "आज बहुत गर्मी है: पानी पीते रहें और छाँव में रहें।"; `coldTip` → "It is cold today: keep warm and drink warm fluids." / "Aaj thand hai: garam kapde pehnein aur garam cheezein piyein." / "आज ठंड है: गरम कपड़े पहनें और गरम चीज़ें पिएँ।". The heat floor uses the existing `neverGreen` flag (question 7 option index 1 or 2). `useCareChat` calls `currentWeather(db)` before `beginCheckin`.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: weather shapes the practice check-in and appears on the result and PDF`.

### Task 6: Prescriptions — storage, photos and the add form

**Files:**
- Run: `npx expo install expo-image-picker`
- Modify: `app.json` (plugin `["expo-image-picker", { "cameraPermission": "Sukoon uses the camera to photograph prescriptions.", "photosPermission": false }]`), `src/db/migrations.ts` (append the table below), `src/db/members.ts` (`removeMember` also deletes prescriptions and resolves the photo paths to delete), `app/(tabs)/family.tsx` (delete those files), `app/(tabs)/chat.tsx` (button)
- Create: `src/db/prescriptions.ts`, `src/prescriptions/photos.ts`, `src/prescriptions/PrescriptionForm.tsx`, `src/prescriptions/prescriptionCopy.ts`, `app/prescription/new.tsx`
- Test: `tests/db/prescriptions.test.ts`, `tests/prescriptions/form.test.tsx`, `tests/db/members.test.ts` (removal)

**Interfaces:**
- Table: `CREATE TABLE prescriptions (id TEXT PRIMARY KEY NOT NULL, member_id TEXT NOT NULL, visit_date TEXT NOT NULL, doctor TEXT NOT NULL DEFAULT '', medicines TEXT NOT NULL DEFAULT '[]', notes TEXT NOT NULL DEFAULT '', photo_path TEXT, created_at TEXT NOT NULL)`
- Produces: `type Prescription = { id: string; memberId: string; visitDate: string /* YYYY-MM-DD */; doctor: string; medicines: string[]; notes: string; photoPath: string | null; createdAt: string }`; `addPrescription(db, p: Omit<Prescription, 'id' | 'createdAt'>, deps?: CheckinDeps): Promise<string>`; `listPrescriptions(db, memberId): Promise<Prescription[]>` (newest visit first); `latestPrescription(db, memberId): Promise<Prescription | null>`; `removeMember(db, id): Promise<string[]>` (photo paths of the removed prescriptions); `savePhoto(uri: string): Promise<string>` (copies into `Paths.document/prescriptions/<uuid>.jpg`); `deletePhotos(paths: string[]): void` (never throws); `parseVisitDate(text: string): string | null` (DD/MM/YYYY → YYYY-MM-DD, rejects impossible dates and future dates).

- [ ] **Step 1: Write the failing tests**
  - db: `it('adds and lists prescriptions newest visit first, only for that member')`; `it('latestPrescription is null with none')`; `it('removeMember deletes the member's prescriptions and returns their photo paths')`; migrations: user_version 3.
  - `it.each([['12/10/2026', '2026-10-12'], ['1/2/2026', '2026-02-01'], ['31/02/2026', null], ['12-10-2026', '2026-10-12'], ['', null], ['01/01/2099', null]])('parseVisitDate(%j)')`.
  - form: `it('Save is refused until a member is chosen and the date is valid, with the reason under the field')`; `it('preselects the member when there is only one')`; `it('saves doctor, date, medicines and notes, then shows "Prescription saved" and goes back')`; `it('a picked photo is copied with savePhoto and shown; Remove photo clears it')`; `it('cancelling the picker changes nothing')`; `it('a refused camera permission shows CAMERA_REFUSED and the form still saves without a photo')`; `it('a failed save keeps everything typed and shows SAVE_FAILED')`.
  - chat tab: `it('shows "Add a prescription" when there is at least one member, and it opens /prescription/new')`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Copy in `prescriptionCopy.ts`: `ADD_PRESCRIPTION = 'Add a prescription'`, `ADD_PRESCRIPTION_HINT = 'From a past doctor visit'`, `WHO_FOR = 'Who is it for?'`, `PHOTO = 'Photo of the prescription'`, `TAKE_PHOTO = 'Take a photo'`, `CHOOSE_PHOTO = 'Choose from gallery'`, `REMOVE_PHOTO = 'Remove photo'`, `DOCTOR = "Doctor's name"`, `VISIT_DATE = 'Date of the visit'`, `VISIT_DATE_HINT = 'Like 12/10/2026'`, `MEDICINES = 'Medicines written on it'`, `NOTES = 'Anything else the doctor said'`, `SAVE = 'Save prescription'`, `SAVED = 'Prescription saved'`, `CHOOSE_MEMBER = 'Choose who it is for.'`, `BAD_DATE = 'Please write the date like 12/10/2026.'`, `CAMERA_REFUSED = "Camera is off for Sukoon. You can still choose a photo, or save without one."`, `SAVE_FAILED = 'Could not save the prescription. Please try again.'`. Photos are scaled by the picker (`quality: 0.7`); mock `expo-image-picker` and `expo-file-system` in tests. Medicines use the existing `TagInput` with no suggestions.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: add prescriptions from a past doctor visit`.

### Task 7: Prescriptions on the member page, in the chat opening and in the PDF

**Files:**
- Modify: `src/member/dashboard/loadDashboard.ts`, `src/member/dashboard/MemberDashboard.tsx`, `src/engine/CareEngine.ts`, `src/domain/careCopy.ts`, `src/engine/PracticeEngine.ts`, `src/chat/careSession.ts`, `src/export/pdf.ts`, `src/export/exportMemberReport.ts`
- Create: `src/member/dashboard/PrescriptionList.tsx`, `src/prescriptions/PhotoViewer.tsx`
- Test: dashboard test, `tests/engine/practice.test.ts`, `tests/chat/careSession.test.ts`, `tests/export/pdf.test.ts`

**Interfaces:**
- Consumes: `Prescription`, `listPrescriptions`, `latestPrescription` (Task 6).
- Produces: `CareContext.latestPrescription?: { visitDate: string; doctor: string }`; `prescriptionLine(p: { visitDate: string; doctor: string }, lang: Lang): string`; `memberReportHtml(member, checkins, generatedAt, prescriptions: Prescription[] = [])`.

- [ ] **Step 1: Write the failing tests**
  - dashboard: `it('lists prescriptions with date, doctor and medicines')`; `it('tapping a photo thumbnail opens it full size, with a Close button')`; `it('shows nothing about prescriptions when there are none')`.
  - engine: `it('the opening mentions the latest prescription')` (contains `prescriptionLine`); `it('a doctor name is optional: the line still reads')`; `it('without one the opening is unchanged')`.
  - session: `it('beginCheckin passes the latest prescription to the engine')`.
  - pdf: `it('has a Prescriptions section with date, doctor, medicines and notes, escaped, and no photo')`; `it('has no Prescriptions section with none')`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** `prescriptionLine` → "I can see the prescription from Dr Sharma on 12 Oct 2026." (no doctor: "from the visit on 12 Oct 2026") / Hinglish "Mujhe 12 Oct 2026 ki Dr Sharma wali parchi dikh rahi hai." / Hindi "मुझे 12 Oct 2026 की Dr Sharma वाली पर्ची दिख रही है।"; dates via `formatDate`. The opening appends it after the weather line. The PDF section heading is "Prescriptions".
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: prescriptions on the member page, in the chat opening and in the doctor PDF`.
