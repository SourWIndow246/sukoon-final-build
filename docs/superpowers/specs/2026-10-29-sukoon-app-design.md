# Sukoon — app design (phase 1: Android frontend)

Date: 29 October 2026 · Repo: `SourWIndow246/sukoon-final-build` · Reference app: `SourWIndow246/sukoon-android` (local checkout `C:\D\sukoon`)

## 1. Intent

Sukoon is a calm, doctor-like health companion for Indian families. A parent picks the family member who is unwell. Sukoon interviews them patiently in English, Hindi or Hinglish, using easy questions in everyday Indian words. It ends with one clear answer, shown as a traffic light:

- **Green:** care at home, with what to do and what to watch.
- **Yellow:** watch closely, how to watch, and which doctor to see if it changes.
- **Red:** go to hospital now, with emergency actions.

It keeps each person's medical background, documents, past check-ins and doctor notes. It also knows family history across generations ("bloodline"), so later check-ins can take into account what came before and how long ago it happened.

**Why this build exists.** `sukoon-android` already proves the product. Its code is packed into very long lines, the text is small and hard to read on dark green, and it was not designed around motion. This build is a clean rewrite with the same soul, aimed at looking and feeling like a finished product in front of competition judges.

**Who uses it.** Indian parents and grandparents with little experience using smartphones, often worried and often late at night. Every screen must be readable at a glance, need very little typing, and never feel alarming.

**What it's for right now.** A **competition demo** on **Android only**. It is not going on the Play Store yet.

## 2. Goals, non-goals, anti-goals

**Goals (phase 1)**
- Every screen of the product built and polished as an Android app, working fully offline except for sign-in.
- A design system in one theme file: changing a colour, size, radius or motion timing there changes the whole app.
- Smooth, meaningful motion throughout (see §7), running smoothly on a mid-range Android phone.
- Users add their own family and data. Everything is stored **on the phone**.
- Email-code sign-in through the owner's existing Supabase project.
- A clearly labelled **practice conversation** drives the chat until the real AI arrives in phase 2. It runs the full flow from questions to traffic light to result.
- Phase 2 can plug the real AI in without redesigning screens.

**Non-goals (phase 1)**
- Real AI conversation (phase 2).
- iOS.
- Play Store release, real payments, RevenueCat, SMS OTP, ads.
- Cloud sync of health data, cross-account family sharing.
- Doctor booking, pharmacy, lab tests or loan integrations. The old app's loan offer on red results is dropped entirely.
- Insurance, video calls, wearables.

**Anti-goals (failure even if it "works")**
- Any screen a 60-year-old can't read without glasses or can't work out in a few seconds.
- Anything that feels alarming, salesy or rushed during a health worry.
- The practice conversation being mistaken for a real medical assessment.
- Named diagnoses, disease lists, numeric probabilities, or medicine doses by weight (Crocin dosing etc.). These were dropped on purpose.
- Animation that stutters, delays the user, or ignores the phone's reduce-animation setting.
- Health data leaving the phone in phase 1. The only network calls are sign-in, and optional weather in phase 2.

## 3. Constraints

- **Stack:** Expo SDK 58 (React Native 0.88), TypeScript, Expo Router, Reanimated 4, Gesture Handler. Uses a development build (native modules), not Expo Go. These are the current versions as of 29 Oct 2026.
- **Platform:** Android 8+ phones, arm64. Built locally with the Android toolchain already set up under `C:\D\sukoon\.tools` (or reinstalled the same way), producing an APK to sideload.
- **Name:** Sukoon (lowercase wordmark `sukoon.` as in the reference).
- **Colours:** taken from `sukoon-android` and the screen recording, defined only as tokens (§6).
- **Sign-in:** Supabase email one-time code, using the owner's existing Supabase project. Only the account lives in Supabase.
- **AI (phase 2):** Claude Opus 5.5 (`claude-opus-5-5`), called only from a server; the key never ships in the app.
- **Plans:** free = 5 family members total; Plus = unlimited members, bloodline, full history. Shown at ₹99/month or ₹799/year. In this demo, "Upgrade" switches Plus on locally and says no money is charged.
- **No ads.**

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Fresh Expo app in this repo, small files, porting only proven, tested logic from `sukoon-android` with tests | Slower first days; clean code, motion designed in, cheap to change before competitions |
| B | Copy `sukoon-android` and restyle | Fast start; inherits dense code and demo assumptions, slower after week one |
| C | Flutter or native Kotlin | Smoothest motion; reuses nothing, and phase 2 backend is JavaScript |

The owner chose **A**.

**Logic to port from `sukoon-android`** (rewritten readably, each with tests):
- `src/language.mjs`: per-message English / Hindi / Hinglish detection; latest message decides; numbers and short answers keep the previous language.
- `src/policy.mjs`: `hasUrgentWords` emergency backstop with local-denial handling; `ancestorFlags`, `createsCycle`, `familyLayers` for bloodline.
- `src/family.mjs`: removing a member removes their chats and records and unlinks them as a parent.
- `src/assessment.mjs`: the eight-question interview bank in three languages (practice mode only).
- `src/careCopy.mjs`: emergency result copy in three languages.
- Free-plan limit: **5 members total, any mix of adults and children.** This is my call. The old app's "2 adults + 3 children" split would block a three-generation family (grandparents + parents + a child) on the free plan, which is exactly the bloodline story.

## 5. Screens and flows

Bottom tabs, as in the reference: **Home · Family · Care chat · History · Settings**. Labels are always visible, the icons are large, and the active tab sits in a pill.

### 5.1 First launch
1. **Welcome:** at most 3 calm slides (the worry, what Sukoon does, start), each skippable.
2. **Disclaimer and consent**, shown once and kept short: "Sukoon is not a medical device and does not give diagnoses. Always consult a qualified doctor. In an emergency call 112." The user taps to agree.
3. **Sign in with email:** enter email, receive a 6-digit code, enter it. The session persists, so the app opens straight in afterwards. If the user is offline after the first sign-in, the app still opens.

### 5.2 Family (the Netflix screen; also the app's start screen after sign-in)
- Title: "Who is not feeling well today?" with a Hindi line under it ("Aaj kiski tabiyat theek nahi?").
- A 2-column grid of big face tiles showing name, age, and one short tag (main condition). One tap opens that member.
- An "Add a family member" tile shows free places left ("1 of 5 free places left").
- Long-press a tile for Edit or Remove. Removing asks for confirmation and deletes that member's data (ported rule).
- Empty state on first run: a friendly illustration and a single big "Add your first family member" button. **No pre-filled family.**
- Adding a 6th member on the free plan opens the paywall.
- A Bloodline entry card ("See what runs in the family", Plus badge).

### 5.3 Add / edit a member: a bottom sheet in 3 short steps, each skippable after step 1
1. **Basics:** pick a familiar cartoon face (about 12 Indian faces across ages and genders) or a photo; name; age (or date of birth); gender; relation ("Papa", "Mummy", "Dadi", "Son"…); adult or child.
2. **Health background:** height and weight; blood group (picker); known conditions, allergies and current medicines (tag inputs with common suggestions, e.g. "Diabetes", "BP", "Thyroid", "Asthma", "Penicillin"); vaccination notes; **runs-in-family flags** for adults (diabetes, BP, heart disease, thyroid, cancer, mental health); **parents in the app** (pick up to two existing members as biological parents; cycles are blocked).
3. **Documents** (optional; also reachable later): camera scan, gallery or PDF. Images are read **on the phone** with ML Kit text recognition (Latin and Devanagari). Sukoon pre-fills date, doctor, diagnosis written on the sheet, and medicines, all **editable**, then saves. PDFs: the file is stored and fields are typed by hand (no PDF text extraction in phase 1).

When saved: a toast reads "Profile ready. Add a report, or skip for now."

### 5.4 Member dashboard
- Hero: "Not feeling quite like yourself?" with a big **Start a care chat** button.
- **Family-history alert** (soft yellow banner) when any ancestor has a runs-in-family flag: "Family history: watch for early signs of diabetes (Dadi, Papa)". Tap for the bloodline.
- Health at a glance: age, weight, blood group; chips for allergies and conditions; medicines.
- Medical records: list plus "+"; each record opens with its original file and the extracted fields.
- Check-ins: the last few with their colour, a time-ago label ("20 days ago") and a "doctor's note added" mark.

### 5.5 Care chat (the core)
- From a member's dashboard, or from the Care chat tab, which first asks "Who is unwell?" with the same face tiles.
- **Every check-in starts as a clean chat.** Everything is saved to that member's history.
- **Traffic-light box pinned at the top:** three dark lamps and "Still listening…" with a quiet progress line (questions answered so far). It lights only at the end.
- **Opening line is time-aware**, built from local history: "Papa, 20 din pehle aapko acidity hui thi. Aaj kya takleef hai?" and similar for none / recent / long ago.
- AI messages on the left, the parent's on the right. Each question offers **big full-width answer buttons** plus free text and a **microphone** (speech-to-text in en-IN / hi-IN; the transcript is shown before sending; typing always works).
- The language follows the latest message (ported detector).
- **Interview pace:** never rushed. In practice mode there are eight questions before any non-urgent result. An emergency-words backstop can jump straight to Red at any point.
- **Practice mode labelling:** a permanent small banner reads "Practice conversation — not a medical assessment". The result also carries "Practice result". In phase 2 the banner disappears when the real AI is connected.
- **Ends automatically** once a light is chosen. The lamp lights, the composer disappears, and the result appears below in the same thread with a button to open the full result. "Start a new check-in" begins a fresh chat.

### 5.6 Result (also opens from History)
- The chosen lamp glows. A **meter** (semicircle: green → yellow → red, no numbers) sweeps its needle to the chosen zone. A heading names the action, e.g. "Hospital, abhi" or "Ghar par dekhbhal".
- **Why:** 1–3 plain-language reasons tied to what was said and to history. No disease names.
- **Green:** what to do at home tonight, what to watch, when to escalate.
- **Yellow:** exactly what to watch and *how* (e.g. "check temperature every 4 hours, note it here"), which kind of doctor to see within 24 h, and what would turn it red.
- **Red:** **Call 112** (dialler), **Nearest emergency department** (opens Maps search), "Call a family member" (contacts picker), and what to take along.
- Always: **Add doctor's note after the visit**, **Export for your doctor** (PDF), disclaimer line.

### 5.7 Doctor's note (feedback loop)
- From a result or a check-in: scan the doctor's sheet (same OCR flow). Then one big question: "Did the doctor agree with Sukoon?" with the answers **Yes · Partly · No · Not sure**, plus what the doctor said.
- The note becomes a medical record linked to that check-in. In phase 2 it feeds future assessments as context. Phase 1 stores and displays it, and History shows the agree/disagree mark.

### 5.8 Bloodline (Plus)
- A visual family tree in layers (generations from `familyLayers`), linked through both biological parents, with faces and run-in-family flags.
- **Third generation:** when a child marries and has children, the spouse is added as a member and linked to *their* parents (also added). The grandchild then inherits flags through both sides, using the same traversal across any number of generations.
- Each member shows "Watch for": conditions on their ancestor lines, the relative each came from, and plain early signs to notice. It is worded as family history, not a prediction.

### 5.9 History: "Your health story"
- All check-ins, newest first, filtered by member and by colour (All, Care at home, Observe, Urgent). Each row shows face, date, time-ago, colour and doctor-note mark.
- Free plan shows the last 10 check-ins; older ones are blurred behind "Unlock full history" (paywall). Nothing is deleted.
- **Export for your doctor:** a clean PDF per member (profile, conditions, medicines, allergies, records list, check-ins with results and doctor notes) via the share sheet. Export works on the free plan too.

### 5.10 Settings
- Language: English / Hinglish / Hindi (the labels change; the chat still follows what's typed).
- Appearance: Dark (default) / Light / Phone setting.
- **Text size:** Normal / Large / Extra large, applied app-wide.
- Plan: Free or Plus; a demo upgrade/downgrade switch, clearly labelled.
- Your data: export a backup file (encrypted, via share sheet) and import a backup; delete all data.
- About and disclaimer; sign out.

### 5.11 Paywall (modal)
- Opens when adding member #6, tapping Bloodline, or opening history past 10.
- Explains Plus in three lines with the two prices. "Try Plus (demo — no charge)" turns Plus on locally.

## 6. Design system

All visual values live in `src/theme/tokens.ts`. Components never use raw hex values, sizes or durations. Changing a token changes the app.

**Colour tokens.** Dark is the default, from the recording; light comes from `sukoon-android`'s `palette.ts`.

| Token | Dark | Light |
|---|---|---|
| `bg` | `#0F1A16` | `#F9FAF6` |
| `surface` | `#15261F` | `#FFFFFF` |
| `raised` | `#1B3128` | `#EAF2E6` |
| `hero` | `#1C4C38` | `#1E604B` |
| `line` | `#2A4339` | `#E0E6DE` |
| `text` | `#EEF5F0` | `#213D35` |
| `textMuted` | `#B5C8BD` | `#596A60` |
| `accent` | `#9EDDBB` | `#0F6E56` |
| `primary` (buttons) | `#2E7D5F` | `#0F6E56` |
| `green` / `yellow` / `red` lamp | `#4CC38A` / `#E8B84A` / `#E0625A` | `#0F6E56` / `#B07A12` / `#A32D2D` |

All text/background pairs meet 4.5:1 contrast. Muted text is never used for anything the user must read to act.

**Type.** Nunito Sans (Latin) with Noto Sans Devanagari (Hindi), bundled. Base body is **17 sp** at Normal, scaling ×1.15 for Large and ×1.3 for Extra large, and respecting the phone's font scale. Headings 24–28 sp, weight 800.

**Shape and space.** Radius tokens 12 / 18 / 24, spacing scale 4-8-12-16-24-32, minimum touch target **48 dp**, hairline borders, almost no shadow in dark, soft shadows in light.

**Icons.** Lucide icons with text labels; never icon-only for primary actions; no emoji as icons.

## 7. Motion

Timing tokens: `fast 150ms`, `base 250ms`, `slow 450ms`, `meter 1200ms`, plus one gentle spring for "arrive" and one quicker spring for press feedback. All motion uses Reanimated on the UI thread and animates only transform/opacity.

| Moment | Motion |
|---|---|
| Family screen opens | Face tiles rise and fade in, staggered 60 ms |
| Tap a face | Tile scales down on press, then expands into the member's dashboard (shared-element style) |
| Add-member sheet | Slides up with spring; steps slide sideways; progress dots fill |
| Chat | New messages ease up; the typing indicator breathes; answer buttons stagger in; the tapped answer flies into the user's bubble |
| Progress line | Fills one segment per answered question |
| Result | Composer collapses → chosen lamp glows (red/yellow pulse twice, green once) → needle sweeps over 1.2 s from the green edge to its zone → result cards slide up, staggered |
| OCR | Scan line sweeps the image while reading; fields fade in as they fill |
| Toasts / paywall | Slide and fade; paywall background dims |
| Tabs | Active pill slides between tabs |

With **reduce motion** on (Android setting), everything snaps to its end state with short fades only.

## 8. Data on the phone

- **Encrypted SQLite** (expo-sqlite with SQLCipher). The key is generated on first launch and kept in Android Keystore via SecureStore. This is my call: it's health data, and the cost is low.
- Tables: `members`, `member_parents`, `records` (fields + file path), `checkins` (member, started/ended, light, result JSON stored as `triage_suggestion`, practice flag), `messages` (check-in, role, text, time), `doctor_notes` (record, check-in, agreement), `settings`.
- Files (photos, scans, PDFs) go in the app's private document folder, referenced by path.
- Nothing is ever "deleted to save space". The free plan only hides history beyond 10.
- **Backup:** export the whole database plus files as one encrypted archive through the share sheet; import restores it. This exists because uninstalling the app otherwise loses everything.

## 9. The conversation engine boundary

Screens talk to one interface, `CareEngine`: `start(member, history) → opening`, `reply(answer) → { message, options, progress, result? }`. Phase 1 ships `PracticeEngine`, which uses the eight-question bank, the emergency backstop and a simple rule over the severity and trend answers to pick a light. It is labelled practice everywhere. Phase 2 adds `ClaudeEngine` (server-backed) behind the same interface, with the same screens and storage.

## 10. Phase 2 outline (not designed in detail yet)

A Node/Express server (Render, like today's) verifies the Supabase sign-in token and calls Claude Opus 5.5 with the member's profile, dated history, doctor notes, family flags and optional location/weather. It enforces the "never rushed" question gate, the emergency backstop and validated structured results. How much history is sent each time, and whether health data ever syncs to Supabase, will be decided in phase 2's own design.

## 11. Testing and verification

- Unit tests for all ported logic and new rules: language detection, emergency backstop, member limit, bloodline traversal and cycles, member removal, practice engine flow and light choice, time-ago wording, backup round-trip.
- Component tests for key screens.
- End-to-end flows with Maestro on the Android emulator: first run → sign in (test account) → add member → chat → result → doctor note → history → export.
- Checked on a real Android phone for smoothness, readability at Large text and reduce motion.
- Accessibility pass: screen reader labels, contrast, 48 dp targets, font scaling.

## 12. Calls I made (please check)

1. Free plan is **5 members total, any mix**, not 2 adults + 3 children.
2. **Dark mode is the default**, with light mode available.
3. **Voice input** (microphone) is included, because it's in the recording and helps parents who type slowly.
4. **Text-size setting** with Large and Extra large.
5. **Encrypted** on-phone database and encrypted backups.
6. PDFs are stored but their text is typed by hand in phase 1.
7. Red results add "Call a family member"; the loan offer is gone.
8. The practice conversation is always labelled, so judges never mistake it for real AI.
9. Sign-in uses the existing Supabase project **`sukoon`** (ref `yhcrklmyewbugchrxsgc`, Mumbai), the same one `sukoon-android` uses. Email codes must be enabled there.
10. Data on the phone is **kept per signed-in account**: a second email signing in on the same phone sees an empty family, not the first account's.
11. The familiar faces are drawn as **SVG illustrations inside the app**. The old app has no face image files to reuse.

## 13. Build order

The owner wants a demo as soon as possible. Build in this order, so each stage leaves an installable, demo-able APK:

1. **Demo path:** theme and tokens, sign-in, family screen, add/edit member (basics + health background), member dashboard, care chat with practice engine, result with lamp and meter, history list, PDF export.
2. **Depth:** documents with on-device OCR, doctor's notes and the agree/disagree mark, paywall, bloodline with three generations, family-history banners.
3. **Finish:** voice input, text-size setting, backup/import, welcome slides, full motion polish, accessibility pass, Maestro end-to-end runs.

## 14. Left to the builder

File and folder layout; component breakdown; test runners; exact face illustrations (must look Indian, warm and varied); exact copy wording within the tone rules; library choices for PDF generation and Maps intents.
