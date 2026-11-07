# Sukoon group 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read-aloud, voice typing and prescription reading from a photo.

**Architecture:** `src/voice/` wraps expo-speech (`speak`/`stop`) and expo-speech-recognition (`useDictation`) behind small interfaces so the chat code is tested with fakes. A new Edge Function `read-prescription` shares the sign-in and daily-limit helpers with care-chat (moved to `supabase/functions/_shared/edge.ts`), and its pure logic (`_shared/readPrescription.ts`) is tested in Jest.

**Tech Stack:** Expo SDK 58, expo-speech, expo-speech-recognition 58.0.0, expo-image-manipulator, Supabase Edge Functions (Deno), Gemini `generateContent` with inline image data.

**Spec:** `docs/superpowers/specs/2026-11-03-sukoon-group2-voice-rx-design.md`

## Global Constraints

- The mic never sends by itself; text goes into the composer for the person to send.
- Voice languages: Devanagari text / Hindi chat → `hi-IN`; Latin text, English and Hinglish → `en-IN`.
- Settings keys: `readAloud` ('on'|'off', default off), `rxReading` ('on'|'off'|unset).
- Prescription read: names only, at most 15 medicines of ≤ 60 chars, doctor ≤ 80 chars, date `YYYY-MM-DD`, not in the future; counts against `use_ai_reply()`; body ≤ 3 MB; 20 s Gemini timeout, no retry.
- Copy (exact): "Read aloud" / "Stop reading"; "Read questions aloud"; "Voice typing uses Google's speech service, so what you say is sent to Google to be turned into text."; "Read this prescription"; "Reading…"; "Check what was read before you save."; "Couldn't read it. You can type it in."; consent title "Read prescriptions with AI?", body as in spec item 11, buttons "Allow" / "I'll type it myself".
- No logging of photos, text or keys.

## Review Focus

- The person types while dictation is running: typed text must not be overwritten by a late partial result. Test in Task 3.
- Read-aloud of a message containing an emoji or a URL-like token must not throw. Test in Task 1.
- Auto read-aloud must not speak a restored thread, or speak while TalkBack is on. Test in Task 2.
- A prescription reply that has `medicines` as a string, or a date like "31/02/2026", must be handled without crashing (dropped). Test in Task 4.
- The form must not be saved with fields the read filled in if the person leaves; nothing is written until Save. Test in Task 5.

---

### Task 1: Speech output wrapper

**Files:** Create `src/voice/speech.ts`; Test `tests/voice/speech.test.ts`.
**Interfaces:** Produces `voiceFor(text: string): 'hi-IN' | 'en-IN'`; `speak(text: string, onDone?: () => void): Promise<'ok' | 'no-voice'>`; `stopSpeaking(): void`; `isSpeaking(): boolean`.

- [ ] Tests (mock `expo-speech`): Devanagari → hi-IN; Latin → en-IN; mixed with any Devanagari letter → hi-IN; emoji-only → en-IN, no throw. `speak` calls `Speech.stop()` first, then `Speech.speak(text, { language, rate: 0.95, onDone, onStopped })`. When `getAvailableVoicesAsync` returns voices but none for the language → resolves `'no-voice'` without speaking; an empty voice list (unknown) still speaks.
- [ ] Implement; `npx jest tests/voice` passes; install `expo-speech` with `npx expo install expo-speech`; commit.

### Task 2: Speaker buttons and auto read-aloud

**Files:** Modify `src/ui/Bubble.tsx` (optional `onSpeak?: () => void; speaking?: boolean`), `src/chat/ChatThread.tsx`, `src/db/settings.ts` (`readAloud`, `rxReading`), Create `src/settings/VoiceSection.tsx`, `src/voice/useReadAloud.ts`; Modify `src/settings/SettingsScreen.tsx`. Tests `tests/chat/readAloud.test.tsx`, `tests/settings/voiceSection.test.tsx`.
**Interfaces:** Consumes Task 1. Produces `useReadAloud(messages: ChatMessage[], restoredUpTo: number): { speakingKey: number | null; toggle(key: number): void }`.

- [ ] Tests: each assistant bubble has a "Read aloud" button; pressing it calls `speak` with that text and its label becomes "Stop reading"; pressing again calls `stopSpeaking`. User bubbles have none. With `readAloud` on, a new assistant message (key > restoredUpTo) is spoken once; restored ones are not; with `AccessibilityInfo.isScreenReaderEnabled()` true, nothing is spoken automatically. Unmounting calls `stopSpeaking`. A `'no-voice'` result shows the toast from the spec. VoiceSection: a switch "Read questions aloud" saving `readAloud`, and the voice-typing privacy line.
- [ ] Implement; tests pass; full suite; commit.

### Task 3: Voice typing in the composer

**Files:** Create `src/voice/dictation.ts`; Modify `src/chat/Composer.tsx`, `app.json` (plugin `expo-speech-recognition` with `microphonePermission: "Sukoon uses the microphone for voice typing."`, `speechRecognitionPermission: false`, `androidSpeechServicePackages: ["com.google.android.googlequicksearchbox", "com.google.android.as"]`); Test `tests/chat/composerVoice.test.tsx`.
**Interfaces:** Produces `useDictation(lang: Lang): { available: boolean; listening: boolean; start(onText: (text: string) => void): Promise<'ok' | 'denied' | 'failed'>; stop(): void }`.

- [ ] Tests (mock `expo-speech-recognition`): no mic button when `isRecognitionAvailable()` is false; pressing the mic asks permission, then `start({ lang: 'hi-IN' | 'en-IN', interimResults: true, continuous: false, addsPunctuation: true })`; partial results replace the dictated part of the text box (text typed before starting is kept as a prefix); `end` stops listening; nothing is sent until Send; a denied permission shows the spec's toast; typing during dictation stops it and keeps the typed text; the first-ever use shows the privacy toast once (remembered in a `voiceNoticeShown` setting).
- [ ] `npx expo install expo-speech-recognition@58.0.0`; implement; tests pass; commit.

### Task 4: read-prescription function and shared filters

**Files:** Create `supabase/functions/_shared/readPrescription.ts`, `supabase/functions/_shared/edge.ts` (moved `publishableKey`, `isSignedIn`, `withinDailyLimit`, `json`), `supabase/functions/read-prescription/index.ts`; Modify `supabase/functions/care-chat/index.ts` (import from `edge.ts`), `supabase/config.toml` (`verify_jwt = false`), `tsconfig.json` exclude stays; Test `tests/ai/readPrescription.test.ts`.
**Interfaces:** Produces `validateRxRequest(body): { mimeType: 'image/jpeg'; data: string } | string`; `rxGeminiBody(req): object`; `parseRxReading(text: string, today: string): RxReading | null` where `RxReading = { doctor: string; visitDate: string; medicines: string[] }`; `medicineName(raw: string): string`.

- [ ] Tests: `medicineName('Dolo 650 1-0-1')` → `'Dolo'`; `'Tab. Pan-D 40mg'` → `'Pan-D'` (leading "Tab."/"Cap."/"Syp." stripped); `'Azithral 500 x 3 days'` → `'Azithral'`; `'650'` → `''`. `parseRxReading`: drops future and impossible dates, clips the doctor, dedupes medicines case-insensitively, caps at 15, returns null for bad JSON or `medicines` not a list, drops a doctor line that `DOSE_ANY` matches. `validateRxRequest`: refuses a non-JPEG mime type, empty or non-base64 data, data over 3 MB.
- [ ] Implement; the Deno handler: POST only, 3 MB content-length check, `isSignedIn`, `validateRxRequest`, `withinDailyLimit` (429 `daily limit`), one Gemini call (`inlineData`), `parseRxReading`, 200 `{ reading }` or 502.
- [ ] Deploy `read-prescription` and redeploy `care-chat` (files: index.ts, `../_shared/careChat.ts`, `../_shared/edge.ts`, and for read-prescription `../_shared/readPrescription.ts`); smoke: GET 405, no auth 401. Commit.

### Task 5: Reading in the prescription form

**Files:** Create `src/prescriptions/readPrescription.ts` (client, `readPrescription(photoUri): Promise<RxReading>` throwing `AiLimitError` on 429), `src/prescriptions/RxConsentSheet.tsx`, Modify `src/prescriptions/PrescriptionForm.tsx`, `src/prescriptions/prescriptionCopy.ts`, `src/settings/AiChatSection.tsx` (an `rxReading` switch); `npx expo install expo-image-manipulator`. Test `tests/prescriptions/readPrescription.test.tsx`.
**Interfaces:** Consumes `RxReading`, `AiLimitError`, `aiReachable()`, `localDay`/`aiRestDay`.

- [ ] Tests: the button shows only with a photo and AI reachable and not resting; first press with `rxReading` unset opens the consent sheet and sends nothing; "I'll type it myself" saves off and sends nothing; Allow saves on and reads; the reading fills only empty fields (a typed doctor stays), adds medicines not already present, shows "Check what was read before you save."; failure shows "Couldn't read it. You can type it in."; a limit error saves `aiRestDay` and shows the resting line; leaving without Save writes no prescription. The image is resized with `manipulateAsync(uri, [{ resize: { width: 1600 } }] or height for portrait, { compress: 0.7, format: JPEG, base64: true })`.
- [ ] Implement; tests pass; full suite; prebuild build; commit.
