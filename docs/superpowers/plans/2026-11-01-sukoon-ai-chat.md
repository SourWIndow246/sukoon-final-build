# Sukoon AI care chat (Gemini) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A real AI care chat (Google Gemini through a Supabase Edge Function that holds the user's key), behind the existing `CareEngine` seam, with every existing safety rule kept.

**Architecture:** Pure, Deno-free protocol and validation code in `supabase/functions/_shared/careChat.ts`, imported by both the Edge Function (`supabase/functions/care-chat/index.ts`, Deno) and the app. The app gets `AiEngine` (backstop first, then the function), an engine choice saved per account with a one-time consent sheet, and resume without the network.

**Tech Stack:** Supabase Edge Functions (Deno), Gemini REST `v1beta/models/{model}:generateContent` with `x-goog-api-key`, `generationConfig.responseMimeType: "application/json"` + `responseSchema`; Expo/React Native app as before.

**Spec:** `docs/superpowers/specs/2026-10-31-sukoon-ai-chat-design.md` (plus the two earlier specs it builds on).

## Global Constraints

- The Gemini key is read only from `Deno.env.get('GEMINI_API_KEY')`. It never appears in the repo, the app, logs, errors or responses. Model: `Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite'`.
- The function verifies the caller: `GET ${SUPABASE_URL}/auth/v1/user` with the caller's bearer token and `apikey: SUPABASE_ANON_KEY` (both env vars are provided by Supabase). Anything but 200 → 401.
- Request caps: at most 40 transcript messages, each at most 1,500 characters; anything over → 400.
- What is sent about the member: relation (never the name), age, gender, adult/child, conditions, allergies, medicines, family-history flags; plus language, weather, latest prescription (date, doctor, medicines), last check-in (complaint, light, ended date) and the transcript. Nothing else.
- No dose or medicine-to-take advice ever reaches the screen (dose filter below). No diagnosis stated as fact.
- The urgent backstop (`hasUrgentWords`) runs on the phone before every send; a hit is red with `emergencyResult` and never calls the function.
- No green or yellow result before 4 answered questions; red any time.
- `src/` keeps its rules (tokens only, `Text` for copy, 48 dp targets). `tsconfig.json` must exclude `supabase/functions/**/index.ts` (Deno globals); the `_shared` file has no imports at all so both runtimes can use it.
- TDD with Jest for everything except the thin Deno handler. Do not run adb, the emulator, an APK build, or any deploy — the controller deploys and runs the device check.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Gemini returns malformed JSON, an empty candidate, a safety block, or a 429/500: the app shows the existing "couldn't send, try again" with Retry, and nothing half-saved. (Task 1 parse tests; Task 3 engine tests with a rejecting `send`.)
2. A model answer containing a dose ("take 500 mg paracetamol twice", "2 goli", "10 ml") never reaches the screen. (Task 1 dose-filter table.)
3. The model tries to finish green after one answer: the server asks once more; if it still does, the app does not end the check-in. (Task 1 gate test; Task 2 retry note; Task 3 engine test.)
4. An unfinished AI check-in reopened offline resumes from storage without a network call, and a practice check-in still resumes by replay. (Task 4 tests.)
5. A person who declines the consent, or is not signed in, always gets the practice chat; the AI is never called. (Task 4 tests.)

---

### Task 1: Shared protocol, prompt and validation (pure TypeScript)

**Files:**
- Create: `supabase/functions/_shared/careChat.ts`
- Modify: `tsconfig.json` (`"exclude": ["supabase/functions/**/index.ts", "node_modules"]`)
- Test: `tests/ai/careChatProtocol.test.ts`

**Interfaces (Produces):**
- `type Light = 'green' | 'yellow' | 'red'`; `type ChatLang = 'English' | 'Hindi' | 'Hinglish'`
- `type ChatProfile = { relation: string; age: number; gender: string; kind: string; conditions: string[]; allergies: string[]; medicines: string[]; familyFlags: string[] }`
- `type ChatRequest = { lang: ChatLang; profile: ChatProfile; weather?: { tempC: number; feelsLikeC: number; humidity: number }; prescription?: { visitDate: string; doctor: string; medicines: string[] }; lastCheckin?: { complaint: string; light: Light; endedAt: string }; transcript: { role: 'user' | 'assistant'; text: string }[] }`
- `type ModelResult = { light: Light; heading: string; reasons: string[]; doNow: string[]; watchFor: string[]; howToWatch: string[]; doctor: string }`
- `type ModelTurn = { message: string; options: string[]; done: boolean; result?: ModelResult }`
- `MAX_MESSAGES = 40`, `MAX_CHARS = 1500`, `MIN_ANSWERS = 4`, `MAX_OPTIONS = 4`
- `validateRequest(body: unknown): ChatRequest | string` (a string is the reason it was refused)
- `answeredCount(transcript): number` — user messages after the first (the complaint)
- `systemInstruction(lang: ChatLang): string`
- `geminiBody(req: ChatRequest): object` — `{ systemInstruction: { parts: [{ text }] }, contents: [...], generationConfig: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA, temperature: 1 } }`; the first `contents` entry is a user part with the profile/context as plain labelled lines, then the transcript mapped `assistant → model`.
- `RESPONSE_SCHEMA` (OpenAPI subset: `type: 'OBJECT'`, properties for every `ModelTurn` field, `light` with `enum`)
- `DOSE = /\b\d+(\.\d+)?\s?(mg|mcg|g|ml|tablets?|tabs?|capsules?|goli|गोली|drops?)\b|\b(once|twice|thrice)\s+(a|per)\s+day\b|\b(din mein|दिन में)\s+\S+\s+(baar|बार)\b/i`
- `parseModelTurn(text: string, answered: number): ModelTurn | null` — `null` for bad JSON / wrong shape; trims; caps options at 4 and drops empties; drops every result line matching `DOSE` (and drops options and the message line if they match, replacing a dosed message with the plain question "Please tell me a little more." in the request language is NOT done here — a dosed `message` makes the whole turn `null`); a `done` turn with a non-red result when `answered < MIN_ANSWERS` comes back with `done: false` and no `result` (the caller decides to retry); a red result is always kept.
- `needsMoreQuestions(turn, answered): boolean` — true when the model tried to finish non-red too early (used by the server to retry once).

- [ ] **Step 1: Write the failing tests** in `tests/ai/careChatProtocol.test.ts`:
  - `validateRequest`: accepts a full valid request; refuses non-object, unknown lang, 41 messages, a 1,501-char message, a transcript role other than user/assistant, a missing profile — each with a reason string.
  - `answeredCount`: complaint only → 0; complaint + 3 replies → 3.
  - `systemInstruction(lang)` mentions: one question at a time; up to 4 options; emergency warning signs first; at least 4 questions before a green or yellow result; never doses or medicine names to take; never a diagnosis as fact; reply in the person's language (Hinglish in Latin letters, Hindi in Devanagari).
  - `geminiBody`: model role mapping; profile lines include relation and conditions; contain no `name` field; include weather/prescription lines only when given.
  - `parseModelTurn`: valid → turn; bad JSON → null; options capped at 4; `it.each(['Take 500 mg paracetamol', 'do goli din mein do baar', '10 ml syrup', 'twice a day', '2 tablets'])('drops the result line %j')`; dosed `message` → null; early green with answered 2 → done false, no result; early red with answered 1 → kept; green with answered 4 → kept.
- [ ] **Step 2: Run** `npx jest tests/ai/careChatProtocol.test.ts` — FAIL.
- [ ] **Step 3: Implement** in `supabase/functions/_shared/careChat.ts` with no imports.
- [ ] **Step 4: Run** it, then `npm test` and `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(ai): shared care-chat protocol, prompt and safety filters`.

### Task 2: The Edge Function

**Files:**
- Create: `supabase/functions/care-chat/index.ts`, `supabase/config.toml` (only `[functions.care-chat] verify_jwt = true`)
- Test: none in Jest (Deno); the handler stays a thin wrapper over Task 1. Controller verifies after deploy.

**Interfaces:**
- Consumes: everything from Task 1 (import `'../_shared/careChat.ts'`).
- Produces: `POST /functions/v1/care-chat` with a `ChatRequest` JSON body → `200 { turn: ModelTurn }`; `400 { error }` invalid request; `401 { error: 'not signed in' }`; `503 { error: 'not configured' }` when `GEMINI_API_KEY` is missing; `502 { error: 'model unavailable' }` on a Gemini failure or an unparseable answer after one retry.

- [ ] **Step 1: Implement `Deno.serve`**: method check (POST only, else 405); auth check (Global Constraints); `validateRequest`; `fetch` Gemini with `geminiBody`, 20 s `AbortSignal.timeout`; read `candidates[0].content.parts[0].text`; `parseModelTurn`; if `null` or `needsMoreQuestions`, retry once (for the early-finish case append a user part "Please ask more questions before giving a result."); never log the request, the answer or the key; respond JSON.
- [ ] **Step 2:** `npm run typecheck` still clean (the file is excluded); `npm test` unaffected.
- [ ] **Step 3: Commit** `feat(ai): care-chat Edge Function calling Gemini`.

### Task 3: `AiEngine` in the app

**Files:**
- Create: `src/ai/AiEngine.ts`, `src/ai/careChatClient.ts`, `src/ai/aiCopy.ts`
- Modify: `src/engine/CareEngine.ts` (optional `resume?(ctx: CareContext, stored: { role: 'user' | 'assistant'; text: string; options: string[] }[]): Promise<EngineTurn>`)
- Test: `tests/ai/aiEngine.test.ts`, `tests/ai/careChatClient.test.ts`

**Interfaces:**
- Consumes: `ChatRequest`, `ModelTurn`, `answeredCount` from `supabase/functions/_shared/careChat`; `hasUrgentWords`, `hasSelfHarmWords`; `emergencyResult`, `openingMessage` from careCopy.
- Produces: `class AiEngine implements CareEngine` with `constructor(send: (req: ChatRequest) => Promise<ModelTurn>)`; `sendCareChat(req: ChatRequest): Promise<ModelTurn>` (default `send`: `getSupabase().functions.invoke('care-chat', { body: req })`, 25 s timeout, throws `Error` on any failure, on a missing client or on a missing session); `toProfile(member: Member): ChatProfile`; `AI_EXPECTED = 8`; `AI_RESULT_TAG = 'AI suggestion — not a medical assessment'`; `AI_BANNER = 'Smart chat by AI — not a doctor'`.

- [ ] **Step 1: Write the failing tests**:
  - `start()` returns the same opening as `openingMessage(...)` with weather/prescription, no options, and never calls `send`.
  - The first reply is the complaint: returned turn has `complaint`, `answered: 0`, the model's message and options; `send` received a transcript of `[assistant opening, user complaint]` and a profile with no name.
  - `it.each(['I cannot breathe', 'saans nahi aa rahi', 'I want to die'])('backstop %j: red at once, send never called')` — self-harm adds the Tele-MANAS line as in the practice engine.
  - A `done` turn with a result → `result` with `practice: false`, `answered` = replies after the complaint; later replies return the same final turn.
  - `send` rejects → `reply()` rejects; the transcript is unchanged so a Retry sends the same request again.
  - A non-done turn with no result after `answered >= MIN_ANSWERS` just continues.
  - `resume(ctx, stored)` returns the last stored assistant message with its options and the right `answered`, without calling `send`; the next `reply` sends the full stored transcript plus the new reply.
  - client: no session → throws; invoke error → throws; timeout → throws; success → the `turn`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(ai): AiEngine with the backstop first and resume from storage`.

### Task 4: Choosing the engine, consent, resume and labels

**Files:**
- Modify: `src/db/settings.ts` (`SettingKey` + `'aiChat'`), `src/chat/careSession.ts`, `src/chat/useCareChat.ts`, `src/chat/CareChatScreen.tsx`, `src/chat/PracticeBanner.tsx` (or a sibling), `src/settings/SettingsScreen.tsx`, `src/settings/settingsCopy.ts`, `src/result/ResultHeader.tsx`, `src/export/pdf.ts`
- Create: `src/settings/AiChatSection.tsx`, `src/chat/AiConsentSheet.tsx`, `src/chat/engineChoice.ts`
- Test: `tests/chat/engineChoice.test.ts`, `tests/screens/careChat.test.tsx` additions, `tests/settings/aiChat.test.tsx`, result/pdf label tests

**Interfaces:**
- Consumes: `AiEngine`, `sendCareChat`, `AI_RESULT_TAG`, `AI_BANNER` (Task 3).
- Produces: `type EngineKind = 'practice' | 'ai'`; `readAiChoice(db): Promise<'on' | 'off' | 'unset'>`; `makeEngine(kind: EngineKind): CareEngine`; `useCareChat(memberId, makeEngine)`; `openCheckin(db, memberId, makeEngine, newKind: EngineKind)` — an unfinished check-in resumes with `practice ? 'practice' : 'ai'` (AI ones through `engine.resume`), a new one uses `newKind` and `startCheckin(..., practice = newKind === 'practice')`.

- [ ] **Step 1: Write the failing tests**:
  - choice: no session (`getSupabase()` null or no cached user) → practice whatever the setting; `aiChat` 'off' → practice; 'on' → ai; unset → the screen shows the consent sheet first.
  - consent sheet copy: title "Use Sukoon's smart chat?"; body "To understand the conversation, Sukoon sends it and {relation}'s health details (age, conditions, medicines, allergies) to Google's Gemini AI. Their name is not sent. You can change this in Settings."; buttons "Allow" and "Use the practice chat"; the answer is saved and the chat opens with that engine.
  - Settings: "Smart chat (AI)" `SwitchRow`, hint "Uses Google's Gemini to understand free replies. Needs internet."; turning it on saves 'on'; off saves 'off'.
  - resume: an unfinished AI check-in opened with the AI engine resumes with no `send` call; an unfinished practice check-in still replays.
  - labels: AI chat shows `AI_BANNER` instead of the practice banner; an AI result shows `AI_RESULT_TAG`; the PDF shows "AI suggestion" for `practice: false` check-ins from this version (practice ones unchanged).
  - offline: `send` failing shows the existing reply error with Retry (no new UI).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Settings order: Log out, Appearance, Easy reading, Use local weather, Smart chat (AI), Chat language, Plan, About.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(ai): choose the smart chat with consent; resume and labels`.
