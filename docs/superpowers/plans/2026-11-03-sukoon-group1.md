# Sukoon group 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 30-a-day AI reply limit per account with a practice-chat fallback, plus fixes for D2 (disclaimer after a fresh install), D3 (A4, readable PDF name) and D4 (face preview).

**Architecture:** A Postgres counter bumped by a `security definer` RPC with the caller's own token; `care-chat` refuses with 429 over the limit; the app maps that to a `limit` chat error, saves `aiRestDay`, and the engine choice falls back to practice for the rest of the day.

**Tech Stack:** Supabase Postgres + Edge Function (Deno), Expo SDK 58 / RN, Jest.

**Spec:** `docs/superpowers/specs/2026-11-03-sukoon-group1-safety-polish-design.md`

## Global Constraints

- Limit: 30 replies per account per day, day in `Asia/Kolkata`; the number lives in SQL only.
- No request, reply, name or key in any log, error message or table. The table holds user id, date, count.
- Copy: notice "Smart chat is resting until tomorrow. You can carry on with the practice chat."; button "Carry on with practice chat".
- PDF file name `Sukoon-<relation>-<YYYY-MM-DD>.pdf` (relation, never the name); paper A4 (595 × 842 pt).
- Android only; no new native modules in this group.

## Review Focus

- A phone whose clock date differs from India's date: `aiRestDay` must clear the next local day even if the server's day hasn't turned; a 429 again simply sets it again (no loop, no crash). Test in Task 3.
- A relation with spaces, slashes or Devanagari ("Bade Papa", "माँ", "Dad/Papa"): the file name must be safe; unsafe characters become `-`, empty becomes `Family`. Test in Task 4.
- A 429 for any other reason (Supabase rate limiting) must not be read as the daily limit: only `{ error: 'daily limit' }` is. Test in Task 2.
- A limit hit while resuming a stored AI check-in: the same notice, nothing lost. Covered by Task 3's hook test.
- An urgent message after the limit is reached still goes red at once on the phone (backstop runs before the send). Test in Task 3.

---

### Task 1: Counter table, RPC, function check

**Files:**
- Create: `supabase/migrations/20261103000000_ai_usage.sql`
- Modify: `supabase/functions/care-chat/index.ts`
- Modify: `supabase/functions/_shared/careChat.ts` (export `DAILY_LIMIT_ERROR = 'daily limit'`)

**Interfaces:**
- Produces: SQL `public.use_ai_reply() returns boolean`; HTTP `429 { error: 'daily limit' }`; TS `DAILY_LIMIT_ERROR`.

- [ ] **Step 1:** Write the migration: table `ai_usage(user_id uuid references auth.users on delete cascade, day date, replies int not null default 0, primary key(user_id, day))`, RLS enabled, no policies; `use_ai_reply()` plpgsql `security definer set search_path = ''`, returns false when `auth.uid()` is null, upserts `(uid, (now() at time zone 'Asia/Kolkata')::date, 1)` / `replies = least(replies + 1, 1000000)` returning replies, returns `replies <= 30`; `revoke all … from public, anon`; `grant execute … to authenticated`.
- [ ] **Step 2:** Apply it to project `yhcrklmyewbugchrxsgc` (MCP `apply_migration`), then `get_advisors` security: expect no new warning for `ai_usage`.
- [ ] **Step 3:** In `index.ts` add `withinDailyLimit(authorization): Promise<boolean | null>` (POST `{SUPABASE_URL}/rest/v1/rpc/use_ai_reply`, headers Authorization = caller's, apikey = publishable key, 5 s timeout; `true`/`false` from the JSON body, `null` on any failure). Call it after `isSignedIn`; `false` → `json(429, { error: DAILY_LIMIT_ERROR })`; `null` → `json(502, { error: 'model unavailable' })` (fail closed).
- [ ] **Step 4:** Deploy `care-chat` (MCP `deploy_edge_function`, both files, verify_jwt false). Smoke: no auth → 401; GET → 405.
- [ ] **Step 5:** Commit.

### Task 2: Client limit error

**Files:** Modify `src/ai/careChatClient.ts`; Test `src/ai/__tests__/careChatClient.test.ts`

**Interfaces:** Produces `export class AiLimitError extends Error` (message `'The smart chat has reached today\'s limit.'`) and `isAiLimitError(e: unknown): e is AiLimitError`.

- [ ] **Step 1: Failing tests:** `invoke` resolving `{ data: null, error: FunctionsHttpError-like { context: Response(429, '{"error":"daily limit"}') } }` → rejects with `AiLimitError`; 429 with `'{"error":"too many"}'` → plain `Error` (not `AiLimitError`); 500 → plain `Error`; the limit error's message never contains the request text.
- [ ] **Step 2:** Run `npx jest src/ai/__tests__/careChatClient.test.ts` → FAIL.
- [ ] **Step 3:** In `call`, when `error` has `context` with `status === 429`, read `await context.clone().json()` safely; `error === DAILY_LIMIT_ERROR` → throw `AiLimitError`. `sendCareChat`'s catch rethrows an `AiLimitError` unchanged, everything else as today.
- [ ] **Step 4:** Tests pass. **Step 5:** Commit.

### Task 3: Resting day, notice, practice fallback

**Files:**
- Modify: `src/db/settings.ts` (key `aiRestDay`), `src/chat/engineChoice.ts`, `src/chat/useCareChat.ts`, `src/chat/ChatNotice.tsx`, `src/chat/ChatThread.tsx`, `src/ai/aiCopy.ts`
- Test: `src/chat/__tests__/engineChoice.test.ts`, `src/chat/__tests__/useCareChat.test.tsx`, `src/chat/__tests__/ChatNotice.test.tsx`

**Interfaces:**
- Consumes: `isAiLimitError` (Task 2).
- Produces: `localDay(now: Date): string` (`YYYY-MM-DD`, phone's local date) and `restAiToday(db, now?)` in `engineChoice.ts`; `ChatError = 'save' | 'reply' | 'limit'`; `CareChat.carryOnPractice(): Promise<void>`; copy `AI_RESTING`, `AI_CARRY_ON` in `aiCopy.ts`.

- [ ] **Step 1: Failing tests:**
  - `chooseEngineKind` returns `'practice'` when `aiChat`=on and `aiRestDay` = `localDay(now)`; returns `'ai'` when `aiRestDay` is yesterday.
  - Hook: engine `reply` rejects with `AiLimitError` → `error === 'limit'`, `aiRestDay` saved as today, options empty; `carryOnPractice()` → a new check-in shown with `kind === 'practice'`, `error === null`; the earlier AI check-in is still stored unfinished.
  - Hook: after the limit, an urgent message in the practice check-in still ends red.
  - `ChatNotice` with `error="limit"` shows `AI_RESTING` and a button `AI_CARRY_ON` calling `onCarryOn`; no "Try again".
- [ ] **Step 2:** Run those test files → FAIL.
- [ ] **Step 3:** Implement. In `advance`'s reply catch: `isAiLimitError` → `await restAiToday(db)` (a failed save is ignored), `live.current.pending = null`, `patch({ error: 'limit' })`. `carryOnPractice` = `startNew` with kind forced to `'practice'`. `ChatThread` passes `onCarryOn={() => void chat.carryOnPractice()}`; the Composer is disabled while `error === 'limit'`.
- [ ] **Step 4:** `npx jest src/chat` passes; `npx tsc --noEmit` clean. **Step 5:** Commit.

### Task 4: PDF on A4 with a readable name (D3)

**Files:** Modify `src/export/exportMemberReport.ts`; Create `src/export/reportName.ts`; Test `src/export/__tests__/reportName.test.ts`, existing `exportMemberReport` test.

**Interfaces:** Produces `reportFileName(relation: string, now: Date): string`.

- [ ] **Step 1: Failing tests:** `reportFileName('Papa', 2026-11-03)` → `'Sukoon-Papa-2026-11-03.pdf'`; `'Bade Papa'` → `'Sukoon-Bade-Papa-…'`; `'Dad/Papa'` → `'Sukoon-Dad-Papa-…'`; `'माँ'` → kept (Devanagari allowed); `'  '` → `'Sukoon-Family-…'`. Export test: `printToFileAsync` called with `width: 595, height: 842`; the shared and remembered uri ends with the readable name.
- [ ] **Step 2:** FAIL. **Step 3:** Keep letters (Latin + Devanagari ranges, no `\p{}`), digits; collapse the rest to `-`, trim `-`. After printing, move the file to `<same directory>/<name>` with expo-file-system (`File.move`), deleting any older file of that name first; remember and share the new uri; if the move fails, share the original. **Step 4:** Pass. **Step 5:** Commit.

### Task 5: D2 and D4 on the emulator

**Files:** decided by what reproduces.

- [ ] **Step 1:** Build the APK (`scripts/build-apk.ps1`), `adb uninstall in.sukoon.finalbuild`, install, launch: record whether the disclaimer shows. If it does not, find the cause (look at `hasConsented`, SecureStore, the gate's redirect order), write a failing test for it, fix, re-verify. If it does show, record D2 as not reproduced on a true uninstall (the earlier report came from `install -r`, which keeps app data) and change nothing.
- [ ] **Step 2:** Open the member editor in light and dark and with Easy reading on; check the face preview for clipping. Fix only what is seen (likely the preview container's size under the ×1.3 scale), with a render test pinning the size.
- [ ] **Step 3:** Commit, with the screenshots in `C:\D\sukoon-final-build-demo-notes\screens-group1\`.
