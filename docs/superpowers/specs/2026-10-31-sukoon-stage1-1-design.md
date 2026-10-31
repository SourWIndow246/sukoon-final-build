# Sukoon stage 1.1: easy reading, delete, weather, theme icon, prescriptions, log out

Date: 2026-10-31. Builds on `2026-10-29-sukoon-app-design.md`. The user asked for six additions and chose
"defaults" over a design conversation, so every behaviour below is the controller's call, stated to the
user before building.

## Intent

Make the demo friendlier for elderly parents (bigger text, a one-tap theme switch, an obvious Log out),
give families control over what is kept (delete a check-in), and give the care chat more context
(local weather, the last prescription). Android only, data on the phone, practice engine unchanged in
nature: it stays a fixed script, so weather and prescriptions inform it but do not make it "reason".

## Behaviour (defaults chosen)

1. **Easy reading** (Settings switch, off by default, saved per account as `easyReading`): every text
   style ×1.3 (`tokens.type.scale.extraLarge`), body text in the semibold face, buttons at least 56 dp
   tall. Applies app-wide at once.
2. **Delete a check-in** (History): long-press a row (screen readers: a "Delete" accessibility action)
   opens a sheet. The person types **DELETE** (case and surrounding spaces ignored) to enable "Delete
   for ever". It removes the check-in and all its messages. Reverses the original "nothing is ever
   deleted" rule, at the user's request.
3. **Weather** (Settings switch "Use local weather", off by default, saved as `weather`): turning it on
   asks for approximate location; if refused it stays off and says how to allow it. When on, each new
   check-in fetches current weather from Open-Meteo (free, no key) with the location rounded to 2
   decimals (~1 km), 5 s timeout; any failure means no weather and the chat carries on. The weather
   is stored on the check-in (so a resumed check-in replays identically) and:
   - the opening message mentions it;
   - feels-like ≥ 38 °C plus "Drinking or eating less" or "Much less urine" means the result can
     never be green;
   - a green or yellow result gets a heat tip (feels-like ≥ 38 °C) or cold tip (≤ 10 °C) first in
     "Do now";
   - the result screen and the doctor PDF show it.
4. **Theme icon** on Home (top right): sun in dark mode, moon in light mode; one tap switches and saves
   `appearance`, exactly as Settings does.
5. **Prescriptions**: "Add a prescription" on the Care chat tab opens a form: family member, optional
   photo (camera or gallery, copied into the app's private folder), doctor's name, visit date
   (DD/MM/YYYY, defaults to today), medicines (list), notes. Saved on the phone. Shown on the member's
   page (tap a photo to see it full size), listed in the doctor PDF (words only), and the chat's opening
   message mentions the latest one. No reading text from photos yet; Sukoon never suggests doses.
   Removing a member removes their prescriptions and photos.
6. **Log out**: "Sign out" becomes "Log out" everywhere and moves to the top of Settings.

## Non-goals

OCR of prescriptions, editing or deleting a single prescription, deleting several check-ins at once,
weather forecasts, any weather or prescription use beyond the list above, backend/AI work.

## Constraints

New native modules: `expo-location`, `expo-image-picker` (so the APK needs `-Prebuild`). Android
permissions: approximate location and camera only. Nothing else leaves the phone; Open-Meteo gets the
rounded coordinates only.

Prescription photos are kept per account in the app's private folder
(`Paths.document/prescriptions/<userId>/`), protected by Android's app sandbox and `allowBackup: false`,
but not encrypted like the database (controller ruling after the final review; encrypting the photo
bytes is a possible follow-up). Files no prescription row points to are swept after the account's
database opens.

## Approaches

The user opted out of the design conversation; one approach per feature was chosen as the plain fit
for the existing code: theme context for text scaling (the type scale already flows through
`useTheme`), a new migration per new stored thing, the weather fetched on the phone (the phase-2 server
does not exist yet), and prescriptions as typed records with an optional photo (OCR left for later).
