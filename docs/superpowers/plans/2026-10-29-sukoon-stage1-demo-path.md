# Sukoon Stage 1 (Demo Path) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable Android APK that runs the demo path end to end: sign in → add family member → dashboard → practice care chat → traffic-light result with meter → history → PDF export.

**Architecture:** Expo Router app. Screens in `app/` stay thin; they compose UI from `src/ui`, read and write through repositories in `src/db`, and talk to the conversation only through the `CareEngine` interface in `src/engine`. Pure rules (language, urgency, plan limits, bloodline, time-ago) live in `src/domain` and are fully unit-tested. Every visual value comes from `src/theme/tokens.ts`.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript (strict), Expo Router 58, Reanimated 4.7, Gesture Handler 3, expo-sqlite 58 (SQLCipher), expo-secure-store, @supabase/supabase-js 2, react-native-svg, lucide-react-native, expo-print, expo-sharing, @expo-google-fonts/nunito-sans, @expo-google-fonts/noto-sans-devanagari, jest-expo + @testing-library/react-native, better-sqlite3 (tests only), Maestro (e2e).

**Spec:** `docs/superpowers/specs/2026-10-29-sukoon-app-design.md`

## Global Constraints

- Android only; package `in.sukoon.finalbuild`; app name "Sukoon"; wordmark `sukoon.`
- No raw hex colours, font sizes, radii or durations outside `src/theme/tokens.ts`.
- Dark theme default; light theme available; text/background pairs ≥ 4.5:1 contrast.
- Body text 17 sp; minimum touch target 48 dp; icons never alone on primary actions; no emoji as icons.
- Motion: animate transform/opacity only, on the UI thread; honour `useReducedMotion()` by snapping to end state.
- Free plan: 5 members total, any mix. Plus is a local demo toggle; never charges.
- Results are stored as `triage_suggestion`; never the word "diagnosis" in data or copy. No disease names, numeric probabilities or medicine doses in results.
- Practice conversation always shows "Practice conversation — not a medical assessment"; its results show "Practice result".
- Disclaimer copy (exact): "Sukoon is not a medical device and does not give diagnoses. Always consult a qualified doctor. In an emergency call 112."
- Health data never leaves the phone in this stage. Only Supabase auth calls use the network.
- Supabase project ref `yhcrklmyewbugchrxsgc`; URL and anon key come from `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env` (gitignored).
- Local data is scoped per Supabase user id: database file `sukoon-<userId>.db`.

## Review Focus

1. App closed mid-chat, then reopened → the unfinished check-in can be resumed with every message intact (Task 3 test `resumes unfinished check-in`, Task 10 resume prompt).
2. Free-text answer typed instead of tapping a chip → the practice interview still advances and records it (Task 9 test `free text advances`).
3. Emergency words in Hinglish mid-interview ("saans nahi aa rahi") → immediate Red, interview ends (Task 9 test `hinglish emergency mid-interview`).
4. Removing a member who is a parent → their children stay, parent links are removed, the removed member's check-ins and records are gone (Task 2 test `removing a parent keeps children`).
5. Very long or Devanagari names → tiles and headers truncate in one line without breaking layout (Task 6 test `long names truncate`).

---

### File structure

```
app/_layout.tsx               providers: fonts, ThemeProvider, SessionProvider, DbProvider, GestureHandlerRootView
app/index.tsx                 gate: consent → sign-in → /(tabs)/family
app/consent.tsx               one-time disclaimer agreement
app/sign-in.tsx               email → code
app/(tabs)/_layout.tsx        5 tabs with sliding active pill
app/(tabs)/home.tsx           hero + recent check-ins
app/(tabs)/family.tsx         Netflix grid
app/(tabs)/chat.tsx           "Who is unwell?" picker
app/(tabs)/history.tsx        health story
app/(tabs)/settings.tsx       appearance, plan toggle, sign out, disclaimer
app/member/[id].tsx           dashboard
app/member/edit.tsx           add/edit sheet (?id=)
app/chat/[memberId].tsx       care chat
app/result/[checkinId].tsx    result
src/theme/tokens.ts           colours (dark/light), type, space, radius, motion
src/theme/ThemeProvider.tsx   useTheme(), mode from settings
src/ui/*.tsx                  Text, Button, Card, Chip, Screen, FaceAvatar, FaceTile, Toast, Sheet, TagInput, TrafficLight, Meter, ProgressLine, Bubble
src/domain/*.ts               types, language, urgent, plan, family, timeAgo, questions, careCopy, contrast
src/engine/CareEngine.ts      interface
src/engine/PracticeEngine.ts  phase-1 engine
src/db/*.ts                   Db interface, open, migrations, members, checkins, settings repos
src/auth/*.ts(x)              supabase client, SessionProvider, email rules
src/export/pdf.ts             member report HTML + print/share
tests/**                      jest tests mirroring src/
.maestro/demo-path.yaml       e2e
```

---

### Task 1: Project scaffold, tokens, theme

**Files:**
- Create: `package.json`, `app.json`, `tsconfig.json`, `babel.config.js`, `jest.config.js`, `.env.example`, `app/_layout.tsx`, `app/index.tsx` (temporary "Hello Sukoon"), `src/theme/tokens.ts`, `src/theme/ThemeProvider.tsx`, `src/domain/contrast.ts`
- Test: `tests/theme/tokens.test.ts`

**Interfaces:**
- Produces: `tokens: { color: { dark: Palette; light: Palette }; type: TypeScale; space: number[]; radius: { sm:12; md:18; lg:24 }; motion: { fast:150; base:250; slow:450; meter:1200; arrive: SpringConfig; press: SpringConfig }; touch: 48 }`; `Palette` keys exactly `bg surface raised hero line text textMuted accent primary onPrimary green yellow red`; `useTheme(): { c: Palette; t: TypeScale; mode: 'dark'|'light'; setMode(m: 'dark'|'light'|'system'): void }`; `contrastRatio(fg: string, bg: string): number`.

- [ ] **Step 1:** `npx create-expo-app@latest . --template blank-typescript` (SDK 58), add Expo Router, Reanimated, Gesture Handler, SVG, fonts, jest-expo; `app.json` sets name Sukoon, slug `sukoon-final-build`, android package `in.sukoon.finalbuild`, `userInterfaceStyle: automatic`, expo-sqlite plugin with `useSQLCipher: true`.
- [ ] **Step 2: Write failing test** `tests/theme/tokens.test.ts`:
  - `contrastRatio('#FFFFFF','#000000')` ≈ 21; `contrastRatio('#777777','#FFFFFF')` ≈ 4.48 (±0.01).
  - for each palette, `text`, `onPrimary` on `primary`, and `text` on `surface` / `raised` / `hero` are ≥ 4.5; `textMuted` on `bg` and `surface` ≥ 4.5.
  - dark palette values equal the spec §6 table (bg `#0F1A16`, surface `#15261F`, raised `#1B3128`, hero `#1C4C38`, line `#2A4339`, text `#EEF5F0`, textMuted `#B5C8BD`, accent `#9EDDBB`, primary `#2E7D5F`, green `#4CC38A`, yellow `#E8B84A`, red `#E0625A`); light likewise.
- [ ] **Step 3:** Run `npx jest tests/theme` → FAIL (module missing).
- [ ] **Step 4:** Implement `contrastRatio` (WCAG relative luminance) and `tokens.ts` with spec values; add `onPrimary` (`#FFFFFF` both). If a spec pair fails 4.5, adjust only that token minimally and note it in the commit message.
- [ ] **Step 5:** Run `npx jest tests/theme` → PASS; `npx tsc --noEmit` → no errors.
- [ ] **Step 6:** `ThemeProvider` resolves `system` via `useColorScheme()`; root layout loads Nunito Sans 400/600/700/800 + Noto Sans Devanagari 400/700 and keeps the splash until loaded.
- [ ] **Step 7:** Commit `feat: scaffold Expo app with Sukoon design tokens`.

### Task 2: Domain rules ported from sukoon-android

**Files:**
- Create: `src/domain/types.ts`, `language.ts`, `urgent.ts`, `plan.ts`, `family.ts`, `timeAgo.ts`
- Test: `tests/domain/*.test.ts`

**Interfaces:**
- Produces:
  - `type Light = 'green'|'yellow'|'red'`; `type Lang = 'English'|'Hindi'|'Hinglish'`
  - `type Member = { id; name; age: number; gender: 'Female'|'Male'|'Other'; kind: 'Adult'|'Child'; face: number; relation: string; heightCm?: number; weightKg?: number; bloodGroup?: string; conditions: string[]; allergies: string[]; medicines: string[]; vaccines: string; familyFlags: string[]; parentIds: string[]; createdAt: string }`
  - `type TriageSuggestion = { light: Light; heading: string; reasons: string[]; doNow: string[]; watchFor: string[]; howToWatch: string[]; doctor: string; practice: boolean }`
  - `detectLanguage(text: string, fallback: Lang): Lang`, `conversationLanguage(userTexts: string[], fallback: Lang): Lang`, `pick<T>(lang: Lang, en: T, hi: T, hing: T): T`
  - `hasUrgentWords(text: string): boolean`
  - `FREE_MEMBER_LIMIT = 5`; `canAddMember(count: number, plus: boolean): boolean`; `placesLeft(count: number, plus: boolean): number | null`
  - `ancestorFlags(id: string, members: Member[]): { condition: string; relative: string }[]`; `createsCycle(childId: string, parentId: string, members: Member[]): boolean`; `familyLayers(members: Member[]): Member[][]`; `unlinkParent(members: Member[], removedId: string): Member[]`
  - `timeAgo(from: Date, now: Date, lang: Lang): string` ("today", "yesterday", "20 days ago", "3 months ago"; Hinglish "aaj", "kal", "20 din pehle", "3 mahine pehle"; Hindi in Devanagari)

- [ ] **Step 1: Write failing tests**, porting cases from `C:\D\sukoon\tests\core.test.mjs`, `language-voice.test.mjs`, `mobile-fixes.test.mjs` plus:
  - language: `"mujhe bukhar hai"` → Hinglish; `"मुझे बुखार है"` → Hindi; `"102"` with fallback Hinglish → Hinglish; `"I have a fever"` → English.
  - urgent: true for `"saans nahi aa rahi"`, `"chest pain spreading to arm"`, `"behosh ho gaye"`; false for `"no chest pain"`, `"behosh nahi hai"`, `"my uncle had a stroke"`.
  - plan: `canAddMember(4,false)` true, `(5,false)` false, `(50,true)` true; `placesLeft(4,false)` 1, `placesLeft(9,true)` null.
  - family: three generations (grandparents with flags → parent → child) — child's `ancestorFlags` lists both grandparents' flags with relative names, via both parent branches; `createsCycle` true when making a child its grandparent's parent; `familyLayers` returns `[grandparents, parents, child]`.
  - `removing a parent keeps children`: `unlinkParent` removes the id from every `parentIds`, keeps other members.
  - timeAgo: 0 days "today"/"aaj", 1 "yesterday"/"kal", 20 "20 days ago"/"20 din pehle", 95 "3 months ago"/"3 mahine pehle".
- [ ] **Step 2:** Run `npx jest tests/domain` → FAIL.
- [ ] **Step 3:** Implement each module; port regexes from `C:\D\sukoon\src\language.mjs` and `src/policy.mjs` as readable, multi-line, commented code.
- [ ] **Step 4:** Run `npx jest tests/domain` → PASS.
- [ ] **Step 5:** Commit `feat: port language, urgency, plan and bloodline rules`.

### Task 3: Encrypted local database and repositories

**Files:**
- Create: `src/db/Db.ts`, `src/db/open.ts`, `src/db/migrations.ts`, `src/db/members.ts`, `src/db/checkins.ts`, `src/db/settings.ts`, `src/db/DbProvider.tsx`
- Test: `tests/db/*.test.ts`, `tests/db/testDb.ts` (better-sqlite3 adapter implementing `Db`)

**Interfaces:**
- Consumes: `Member`, `Light`, `TriageSuggestion` (Task 2).
- Produces:
  - `interface Db { run(sql: string, args?: unknown[]): Promise<void>; all<T>(sql: string, args?: unknown[]): Promise<T[]>; first<T>(sql: string, args?: unknown[]): Promise<T | null>; tx(fn: () => Promise<void>): Promise<void> }`
  - `openDb(userId: string): Promise<Db>`: file `sukoon-<userId>.db`; key = 32 random bytes hex stored in SecureStore under `db-key-<userId>`; `PRAGMA key` first; runs `migrate`.
  - `migrate(db: Db): Promise<void>`: idempotent, `user_version` based. Tables: `members` (JSON columns for arrays), `member_parents(child_id, parent_id)`, `checkins(id, member_id, started_at, ended_at, complaint, light, triage_suggestion JSON, practice INTEGER)`, `messages(id, checkin_id, role, text, options JSON, at)`, `settings(key PRIMARY KEY, value)`.
  - members repo: `listMembers(db)`, `getMember(db,id)`, `saveMember(db, m: Member)`, `removeMember(db, id)` (one transaction: delete member, their check-ins + messages, parent links where they are child or parent).
  - checkins repo: `startCheckin(db, memberId, practice): Promise<string>`, `addMessage(db, checkinId, msg: { role:'user'|'assistant'; text: string; options?: string[] })`, `setComplaint(db, id, text)`, `finishCheckin(db, id, s: TriageSuggestion)`, `getCheckin(db,id)`, `messagesFor(db,id)`, `listCheckins(db, filter?: { memberId?: string; light?: Light })` (newest first), `unfinishedFor(db, memberId)`, `lastFinishedFor(db, memberId): Promise<{ endedAt: string; light: Light; complaint: string } | null>`.
  - settings repo: `getSetting(db,key)`, `setSetting(db,key,value)`; keys `appearance`, `language`, `plus`.
  - `DbProvider` / `useDb()`: opens the db for the signed-in user.

- [ ] **Step 1: Write failing tests** (better-sqlite3 in memory through `testDb.ts`): migrate twice is harmless; save/get member round-trips arrays and parents; `removeMember` removes their check-ins/messages and parent links but not children; `listCheckins` filters by light and orders newest first; `resumes unfinished check-in`: start, add 3 messages, no finish → `unfinishedFor` returns it with 3 messages in order; finished check-in stores `triage_suggestion` JSON.
- [ ] **Step 2:** Run `npx jest tests/db` → FAIL.
- [ ] **Step 3:** Implement repos against `Db`; `open.ts` adapts expo-sqlite (`openDatabaseAsync`, `runAsync`, `getAllAsync`, `getFirstAsync`, `withExclusiveTransactionAsync`).
- [ ] **Step 4:** Run `npx jest tests/db` → PASS.
- [ ] **Step 5:** Commit `feat: encrypted per-account local database`.

### Task 4: Consent, email-code sign-in, routing gate

**Files:**
- Create: `src/auth/supabase.ts`, `src/auth/SessionProvider.tsx`, `src/auth/emailRules.ts`, `app/consent.tsx`, `app/sign-in.tsx`; modify `app/index.tsx`, `app/_layout.tsx`
- Test: `tests/auth/emailRules.test.ts`, `tests/auth/gate.test.ts`

**Interfaces:**
- Produces: `normaliseEmail(s: string): string`, `isEmail(s: string): boolean`, `isCode(s: string): boolean` (exactly 6 digits after stripping spaces); `useSession(): { userId: string | null; loading: boolean; sendCode(email): Promise<void>; verify(email, code): Promise<void>; signOut(): Promise<void> }`; `gateRoute(s: { consented: boolean; userId: string | null }): '/consent' | '/sign-in' | '/(tabs)/family'`.
- Consumes: settings repo `consentAt` (consent is stored in SecureStore before sign-in, key `consentAt`, since the db is per-user).

- [ ] **Step 1: Write failing tests**: `normaliseEmail('  A@B.com ')` → `'a@b.com'`; `isCode('123 456')` true, `isCode('12345')` false; `gateRoute` returns `/consent` when not consented, `/sign-in` when consented with no user, `/(tabs)/family` otherwise.
- [ ] **Step 2:** Run `npx jest tests/auth` → FAIL.
- [ ] **Step 3:** Implement. Supabase client uses SecureStore-backed storage, `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false`; `sendCode` = `signInWithOtp({ email, options: { shouldCreateUser: true } })`; `verify` = `verifyOtp({ email, token, type: 'email' })`. A cached session opens the app offline. Sign-in screen: big email field → "Send code" → 6 large code boxes → errors in plain words next to the field.
- [ ] **Step 4:** Run `npx jest tests/auth` → PASS.
- [ ] **Step 5:** Manual check on the emulator: a real code from the `sukoon` project signs in; killing and reopening the app skips sign-in. If email codes aren't enabled in the project, stop and report it (see the old repo's `docs/supabase-email-setup.md`).
- [ ] **Step 6:** Commit `feat: consent and Supabase email-code sign-in`.

### Task 5: UI kit and faces

**Files:**
- Create: `src/ui/Text.tsx`, `Button.tsx`, `Card.tsx`, `Chip.tsx`, `Screen.tsx`, `Sheet.tsx`, `Toast.tsx`, `TagInput.tsx`, `FaceAvatar.tsx`, `faces.ts`
- Test: `tests/ui/kit.test.tsx`

**Interfaces:**
- Produces: `<Text variant="display|title|body|label|caption" muted? numberOfLines?>`; `<Button label variant="primary|secondary|danger|ghost" icon? onPress loading?>` (min height `tokens.touch`, press spring scale 0.97); `<Card tone="surface|raised|hero">`; `<Chip label selected? onPress>`; `<Screen scroll? title?>` (safe areas, bg); `<Sheet visible onClose>` (spring slide up, backdrop fade); `useToast().show(text)`; `<TagInput value: string[] onChange suggestions: string[]>`; `FACES: FaceSpec[]` (12 entries: skin tone, hair style, accessory such as bindi/glasses/beard/dupatta, age group); `<FaceAvatar face: number size: number>` drawn with react-native-svg.

- [ ] **Step 1: Write failing tests**: Button exposes `accessibilityRole="button"` and its label; its style min height ≥ 48; `FACES.length === 12` and covers child/adult/elder; TagInput adds a tag on submit and ignores duplicates (case-insensitive).
- [ ] **Step 2:** Run `npx jest tests/ui` → FAIL.
- [ ] **Step 3:** Implement with tokens only; motion from `tokens.motion`; `useReducedMotion()` disables springs.
- [ ] **Step 4:** Run `npx jest tests/ui` → PASS.
- [ ] **Step 5:** Commit `feat: Sukoon UI kit and illustrated faces`.

### Task 6: Tabs shell and Family screen

**Files:**
- Create: `app/(tabs)/_layout.tsx`, `app/(tabs)/family.tsx`, `app/(tabs)/home.tsx`, `src/ui/FaceTile.tsx`, `src/ui/TabBar.tsx`
- Test: `tests/screens/family.test.tsx`

**Interfaces:**
- Consumes: `listMembers`, `removeMember`, `canAddMember`, `placesLeft`, `getSetting('plus')`, `FaceAvatar`, `Sheet`.
- Produces: `<FaceTile member onPress onLongPress index>` (entering animation: fade + translateY 16 → 0, delay `index*60`); custom `TabBar` with labels Home, Family, Care chat, History, Settings and a sliding active pill.

- [ ] **Step 1: Write failing tests**: empty list shows "Add your first family member"; with 4 members the add tile says "1 of 5 free places left"; with 5 members and no Plus, pressing add navigates to `/paywall` (stub route showing Plus copy and "Try Plus (demo — no charge)"); `long names truncate`: a 60-character or Devanagari name renders with `numberOfLines={1}`.
- [ ] **Step 2:** Run `npx jest tests/screens/family` → FAIL.
- [ ] **Step 3:** Implement. Title "Who is not feeling well today?" and sub-line "Aaj kiski tabiyat theek nahi?"; tile subtitle `"{age} · {first condition}"`; long-press opens a sheet with Edit / Remove (with confirm "Remove {name}? Their check-ins and records will be deleted."). Home: hero "Not feeling quite like yourself?" + "Start a care chat" → `/(tabs)/chat`, plus the last 3 check-ins.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: tabs and Netflix-style family screen`.

### Task 7: Add / edit member

**Files:**
- Create: `app/member/edit.tsx`, `src/domain/memberForm.ts`
- Test: `tests/domain/memberForm.test.ts`, `tests/screens/memberEdit.test.tsx`

**Interfaces:**
- Consumes: `saveMember`, `getMember`, `listMembers`, `createsCycle`, `TagInput`, `FaceAvatar`.
- Produces: `validateBasics(f: Partial<Member>): Record<string,string>` (name required ≤ 40 chars; age 0–120 integer); `toMember(f, existing?): Member`; suggestion lists `CONDITION_SUGGESTIONS` (Diabetes, BP, Thyroid, Asthma, Heart disease, Fatty liver), `ALLERGY_SUGGESTIONS` (Penicillin, Sulfa, Peanuts, Dust, Lactose), `FAMILY_FLAGS` (diabetes, hypertension, heart disease, thyroid, cancer, mental health).

- [ ] **Step 1: Write failing tests**: empty name → error "Please enter a name"; age 150 → "Please enter an age between 0 and 120"; parent options exclude the member themself and anyone who would create a cycle; saving step 1 alone produces a valid member with empty arrays; family flags only offered when kind is Adult.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the sheet: header "A little about your loved one", "Step 1 of 2 · The basics" / "Step 2 of 2 · Health background", progress dots, sideways step transition, "Save" available from step 1. After save → back to Family with toast "Profile ready. Add a report, or skip for now."
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: add and edit family members`.

### Task 8: Member dashboard

**Files:**
- Create: `app/member/[id].tsx`
- Test: `tests/screens/memberDashboard.test.tsx`

**Interfaces:**
- Consumes: `getMember`, `listMembers`, `ancestorFlags`, `listCheckins({memberId})`, `timeAgo`.

- [ ] **Step 1: Write failing tests**: shows "Health at a glance" with age, weight and blood group ("—" when missing); shows a family-history banner "Family history: watch for early signs of diabetes (Dadi)" when an ancestor has the flag, none otherwise; check-in rows show light and time-ago.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement: hero with "Start a care chat" → `/chat/{id}`; Edit → `/member/edit?id=`; the records section shows "Documents arrive in the next update" placeholder card (stage 2).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: member dashboard`.

### Task 9: CareEngine and PracticeEngine

**Files:**
- Create: `src/engine/CareEngine.ts`, `src/engine/PracticeEngine.ts`, `src/domain/questions.ts`, `src/domain/careCopy.ts`
- Test: `tests/engine/practice.test.ts`

**Interfaces:**
- Consumes: `detectLanguage`, `hasUrgentWords`, `timeAgo`, `pick`, `Member`, `TriageSuggestion`.
- Produces:
  - `interface CareEngine { start(ctx: { member: Member; lastCheckin?: { endedAt: string; light: Light; complaint: string }; now: Date; lang: Lang }): Promise<EngineTurn>; reply(text: string): Promise<EngineTurn> }`
  - `type EngineTurn = { message: string; options: string[]; answered: number; expected: number; complaint?: string; result?: TriageSuggestion }`. The first reply after the opening is the complaint (returned once in `complaint`, not counted in `answered`); the 8 questions follow.
  - `new PracticeEngine()` implements `CareEngine`; `expected = 8`.
  - `questions.ts`: the eight-question bank in English / Hindi / Hinglish from `C:\D\sukoon\src\assessment.mjs`.
  - `careCopy.ts`: `emergencyResult(lang)`, `practiceResult(light, lang, member)` returning `TriageSuggestion` with `practice: true`.
- Light rule (practice only): Red immediately if `hasUrgentWords(text)` or answer 1 is the "Yes · one of these" option. After 8 answers, score = severity (Severe 2, Moderate 1) + trend (Getting worse 1) + intake (Much less urine 2, Drinking or eating less 1); a child under 1 year adds 1. Score ≥ 3 → red; 1–2 → yellow; 0 → green.
- Opening: no previous check-in → `"Aaiye baat karein. {name} ko aaj kya takleef hai?"`. Previous check-in → `"{name}, {timeAgo} aapne bataya tha: \"{complaint}\". Woh ab kaisi hai, aur aaj kya takleef hai?"` (Hinglish; English/Hindi equivalents chosen by `lang`).

- [ ] **Step 1: Write failing tests**: 8 mild answers → green with `practice: true`; Severe + Getting worse → red; Moderate only → yellow; `hinglish emergency mid-interview`: after 3 answers, reply "saans nahi aa rahi" → result red and `answered` stops; `free text advances`: replying "kal raat se" to question 2 moves to question 3; language follows the latest message (English answer after Hinglish switches the next question to English); opening mentions "20 din pehle" when the last check-in ended 20 days before `now`; no result before 8 answers unless urgent.
- [ ] **Step 2:** Run `npx jest tests/engine` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: care engine interface with practice engine`.

### Task 10: Care chat screen

**Files:**
- Create: `app/(tabs)/chat.tsx`, `app/chat/[memberId].tsx`, `src/ui/TrafficLight.tsx`, `src/ui/ProgressLine.tsx`, `src/ui/Bubble.tsx`, `src/chat/useCareChat.ts`
- Test: `tests/chat/useCareChat.test.ts`, `tests/ui/trafficLight.test.tsx`

**Interfaces:**
- Consumes: `CareEngine`, `PracticeEngine`, checkins repo, `getMember`, `lastFinishedFor`.
- Produces: `useCareChat(memberId, engine: CareEngine): { messages; options; answered; expected; result?; send(text): Promise<void>; checkinId; busy }` (persists every turn; calls `setComplaint` when a turn returns `complaint`; on result calls `finishCheckin`); `<TrafficLight light?: Light label: string sub: string>` (lamps dim until `light`; chosen lamp glows, pulsing ×2 for red/yellow and ×1 for green); `<ProgressLine answered expected>`.

- [ ] **Step 1: Write failing tests**: `useCareChat` with a fake engine saves a user message and an assistant message per turn; on a result turn it calls `finishCheckin` once and further `send` calls are ignored; TrafficLight renders three lamps with accessibility label "Traffic light: still listening" and "Traffic light: red, go to hospital now" when red.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the screen: pinned light box ("Still listening…" / "The light turns on once Sukoon is sure"), practice banner, bubbles with enter animation, full-width answer buttons (staggered), composer "Apne shabdon mein batayein…" / "Tell us in your own words…", disclaimer line under the composer. When finished: composer collapses, lamp lights, an inline summary card links to `/result/{id}`, and a "Start a new check-in" button. On opening, if `unfinishedFor` returns a check-in, ask "Continue your last check-in?" (Continue / Start fresh). The Care chat tab shows "Who is unwell?" using FaceTiles.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: care chat with traffic light`.

### Task 11: Result screen with meter

**Files:**
- Create: `app/result/[checkinId].tsx`, `src/ui/Meter.tsx`, `src/actions/emergency.ts`
- Test: `tests/ui/meter.test.ts`, `tests/actions/emergency.test.ts`

**Interfaces:**
- Produces: `needleAngle(light: Light): number` (degrees from the left edge of a 180° arc: green 30, yellow 90, red 150); `<Meter light>` sweeping from 0 to `needleAngle` over `tokens.motion.meter`, zones coloured green/yellow/red, labels "Home care · Observe · Hospital", no numbers; `callEmergency()` → `Linking.openURL('tel:112')`; `nearestEmergency()` → `geo:0,0?q=emergency+hospital+near+me`.

- [ ] **Step 1: Write failing tests**: `needleAngle` values; the emergency helpers build exactly `tel:112` and the geo URL.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the screen: lamp, meter, heading, "Why", then per light: green "What to do at home" + "Watch for"; yellow "Watch for" + "How to watch" + "See a {doctor} within 24 hours if…"; red **Call 112** (danger button), **Nearest emergency department**, "What to take along". Always: "Export for your doctor", disclaimer, "Practice result" tag when `practice`. Cards slide up staggered after the needle settles.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: result screen with traffic-light meter`.

### Task 12: History and PDF export

**Files:**
- Create: `app/(tabs)/history.tsx`, `src/export/pdf.ts`, `app/(tabs)/settings.tsx`
- Test: `tests/export/pdf.test.ts`, `tests/screens/history.test.tsx`

**Interfaces:**
- Consumes: `listCheckins`, `listMembers`, `messagesFor`, `timeAgo`, plus setting.
- Produces: `memberReportHtml(member: Member, checkins: { startedAt; light; s?: TriageSuggestion; messages }[], generatedAt: Date): string`; `exportMemberReport(memberId): Promise<void>` (expo-print → expo-sharing).

- [ ] **Step 1: Write failing tests**: HTML contains the member name, allergies, conditions, medicines, every check-in date and light, and the disclaimer; HTML-escapes `<script>` in names; history shows the 10 newest for free users and a "Unlock full history" row when there are more; filters All / Care at home / Observe / Urgent map to undefined / green / yellow / red.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement History ("Your health story.", member filter, colour chips, rows) and the export button. Settings: Appearance (Dark / Light / Phone setting), Plan (Free / Plus demo switch), About & disclaimer, Sign out.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: health history and doctor export`.

### Task 13: Android build and demo-path e2e

**Files:**
- Create: `scripts/build-apk.ps1` (adapted from `C:\D\sukoon\scripts\build-apk.ps1`), `.maestro/demo-path.yaml`, `README.md` (run/build/demo instructions)

- [ ] **Step 1:** `npx expo prebuild -p android --clean`; build a release APK with the toolchain in `C:\D\sukoon\.tools` (Java 17, Android SDK), arm64-v8a + x86_64 for the emulator.
- [ ] **Step 2:** Run `npx jest` (all) and `npx tsc --noEmit` → all pass.
- [ ] **Step 3:** Write `.maestro/demo-path.yaml`: launch → consent → (signed-in test session) → add member "Papa", 54 → open dashboard → Start a care chat → answer 8 questions choosing Severe + Getting worse → assert "Go to hospital now" visible → open result → assert "Call 112" → History shows one red check-in.
- [ ] **Step 4:** Install on the emulator in `C:\D\sukoon\.tools\avd`, run `maestro test .maestro/demo-path.yaml` → PASS; screenshot each screen for review.
- [ ] **Step 5:** Commit `chore: Android build script and demo-path e2e`, copy APK to `releases/` (gitignored), and record SHA-256.
