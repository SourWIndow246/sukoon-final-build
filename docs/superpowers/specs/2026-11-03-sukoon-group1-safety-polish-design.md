# Sukoon group 1: AI daily limit and stage-1 leftovers (short design)

Date: 2026-11-03. Builds on `2026-10-31-sukoon-ai-chat-design.md`.

## Intent

Make the demo safe to hand out before adding features. Anyone with the APK can sign up with any
email and spend the owner's Gemini quota, so the AI chat gets a per-account daily limit. Three small
defects from stage 1 are fixed at the same time.

## Decided by the user

- **Limit:** 30 AI replies per account per day.
- **At the limit:** the chat says the smart chat is resting until tomorrow and offers to carry on
  with the practice chat.
- **Real phone:** the user has an Android phone and will test from a checklist once the build is ready.

## Behaviour

1. **Counting (server).** A table `public.ai_usage (user_id, day, replies)` in the user's Supabase
   project, with RLS on and no policies, so nothing reads it directly. A `security definer` function
   `use_ai_reply()` takes no arguments, reads the caller from `auth.uid()`, adds one to today's row
   (the day in India time) and returns whether the count is still within 30. Only signed-in users may
   call it, and only for themselves; the limit lives in SQL, not in the request. Nothing about the
   conversation is stored: only a user id, a date and a number. (controller)
2. **Function.** `care-chat` calls `use_ai_reply()` with the caller's own token after the sign-in check
   and before Gemini. Over the limit: `429 { error: 'daily limit' }`, and Gemini is not called. A
   failed Gemini call still counts (controller: no refund path a user could abuse; failures are rare).
3. **App.** The client turns that 429 into a distinct limit error (still carrying no request or reply
   text). The chat saves `aiRestDay` = today's date on the phone, and shows a notice in place of "try
   again": "Smart chat is resting until tomorrow. You can carry on with the practice chat." with the
   button "Carry on with practice chat", which starts a fresh practice check-in for the same member.
   The unfinished AI check-in stays as it is, and can be carried on another day. While `aiRestDay` is
   today, new check-ins use the practice chat and nothing is sent. (controller)
4. **D2, the disclaimer after a fresh install.** Reproduce on the emulator with a full uninstall, then
   fix the cause. (`allowBackup` is already false, so the backup theory is ruled out.)
5. **D3, the PDF.** A4 paper. The shared file is named `Sukoon-<relation>-<YYYY-MM-DD>.pdf`, using the
   relation rather than the name, the same posture as the AI.
6. **D4, the face preview.** The preview in the member editor shows the whole face, not a clipped one.

## Non-goals

A remaining-replies counter in the UI; different limits per user; paid tiers; refunds for failed calls.

## Outside the app (the user's to do)

Set a budget alert on the Gemini key's Google Cloud project, a second line of defence.

## Approaches considered

- **Chosen: a count in Supabase, bumped with the caller's own token.** Uses the project the app
  already signs in with, needs no secret key in the function, and a user can only spend their own count.
- Count with the service-role key: also works, but puts a stronger secret in play for no gain.
- Turn off open sign-ups and invite demo accounts: the strongest, but judges couldn't try the app with
  their own email.
