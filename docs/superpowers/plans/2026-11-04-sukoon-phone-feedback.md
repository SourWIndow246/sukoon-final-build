# Sukoon phone feedback round — implementation plan

**Goal:** later red in the smart chat, a first-run disclaimer popup, a chat speaker switch, a
flowchart family tree.

**Spec:** `docs/superpowers/specs/2026-11-04-sukoon-phone-feedback-design.md`

## Global constraints

- No dose, drug or disease advice anywhere. A red result is never lost to a failure.
- TDD: each task's tests are written and seen failing first. `npx jest` and `npx tsc --noEmit` green
  at the end of each task.
- No Co-Authored-By trailer in commits.

## Review focus

1. An early red whose second look fails, times out or returns junk must still be red.
2. An early red for a clear emergency the phone's word list misses (an emergency option tapped)
   must come back red on the second look; the nudge must not talk the model out of it.
3. Turning the speaker on with TalkBack running must not read by itself.
4. A family with a loop, a missing parent or a single person must still draw (no crash, no NaN).
5. Very wide families must scroll sideways, not squash.

## Task 1: Second look for an early red

Files: `supabase/functions/_shared/careChat.ts`, `tests/ai/careChatShared.test.ts` (or the existing
nextTurn tests).

- `isEarlyRed(turn: ModelTurn, answered: number): boolean` — done, red, answered < MIN_ANSWERS.
- `EARLY_RED_NUDGE` (exact text in the spec).
- `nextTurn`: early red → one more call with `EARLY_RED_NUDGE`; second red → red; second question →
  question; second early green/yellow → CONTINUE_LINE turn; second failure/junk → the first red.
- Prompt red rule rewritten as the spec says; a test pins that the old "even after one answer" line
  is gone and the new rule is there.

## Task 2: First-run popup, disclaimer out of chat and result

Files: `app/consent.tsx`, `src/chat/ChatThread.tsx`, `src/result/ResultView.tsx`, their tests.

- Tests: the chat and the result screen no longer show DISCLAIMER; the consent page shows it inside
  a dialog (`testID="consent-popup"`, `accessibilityViewIsModal`), "I understand" still records and
  moves on; PDF and Settings → About still have it.

## Task 3: Speaker switch in the chat header

Files: `src/chat/ChatHeader.tsx`, `src/chat/CareChatScreen.tsx`, `src/chat/ChatThread.tsx`,
`src/voice/useReadAloud.ts`, `src/voice/voiceCopy.ts`, `src/settings/VoiceSection.tsx`, tests.

- `ChatHeader` props gain `readAloud?: { on: boolean; onToggle: () => void }`.
- `useReadAloud` gains `readLatest()`; turning on calls it.
- Tests: off by default; tap turns on, saves `readAloud=on`, reads the latest Sukoon message; new
  messages are then read; tap off stops and saves `off`; no per-message speaker buttons; no
  Settings switch.

## Task 4: Flowchart tree

Files: `src/domain/family.ts` (`familyLayers` partner rule), `src/family/treeLayout.ts`,
`src/family/FamilyTree.tsx`, `src/family/treeCopy.ts`, tests.

- `treeLayout(members, { boxWidth, boxHeight, gapX, gapY })` →
  `{ nodes: { member, x, y }[], links: { points: [number, number][] }[], width, height }`.
- Tests: generations top to bottom; a child below its parents; partner without parents beside
  partner; links join each parent to each child; loops and missing parents give finite numbers;
  screen shows each person as a button opening their page, with "child of" in the label.
