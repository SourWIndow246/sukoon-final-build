# Sukoon AI care chat (Gemini): design

Date: 2026-10-31. Builds on `2026-10-29-sukoon-app-design.md` (phase 2 "real engine") and
`2026-10-31-sukoon-stage1-1-design.md` (weather, prescriptions). The user asked to "integrate an actual
AI" with their own Gemini API key and stored it as the Supabase Edge Function secret `GEMINI_API_KEY`.
Behaviour below is the controller's call where the user did not decide; each such call is marked
(controller).

## Intent

Replace the fixed eight-question practice script with a real conversation that understands free
Hinglish / Hindi / English, asks its own follow-up questions, and uses the member's profile, weather,
latest prescription and last check-in, while keeping every safety rule Sukoon already has.

## Decided by the user

- Provider: Google Gemini, with the user's key. (The base spec named Claude Opus 5.5 for phase 2; the
  design keeps the provider behind one server function so it can be swapped later.)
- The key never ships in the app; it lives only as the Supabase secret `GEMINI_API_KEY`.

## Behaviour (controller)

1. **Server:** one Supabase Edge Function, `care-chat`, deployed to the user's project `sukoon`
   (`yhcrklmyewbugchrxsgc`) with `verify_jwt = false` and the sign-in check done in the function's
   own code. (The app uses a publishable key, not a legacy JWT, and the platform's JWT check only
   understands legacy keys, so the platform check would refuse every call.) The function calls
   `GET {SUPABASE_URL}/auth/v1/user` with the caller's bearer token and the project's publishable key
   as `apikey`; anything but 200 is a 401, so the anon key alone is refused. It validates and caps the
   request (at most 40 messages, 1,500 characters each), calls Gemini `generateContent` with a system
   instruction and a JSON response schema, validates the answer, and returns it. Model from the
   optional secret `GEMINI_MODEL`, default `gemini-3.5-flash-lite` (Google's current recommendation
   for new projects). No request or answer is logged or stored on the server.
2. **What is sent:** relation (not the name), age, gender, adult/child, conditions, allergies,
   medicines, family-history flags, chat language, the weather if the check-in has it, the latest
   prescription (date, doctor, medicines), the last check-in's complaint and light with its date, and
   this check-in's transcript. Nothing else.
3. **The model's job (system instruction):** a calm, plain-language triage helper for Indian families;
   reply in the person's language and script; one short question per turn with up to four tap options
   (always including a "Not sure"-style option when it fits); ask about emergency warning signs first;
   ask at least four questions before any green or yellow result; never name a diagnosis as fact,
   never give medicine names to take or doses, never mention loans, ads or products; end with a result
   in the fixed shape. Output schema: `{ message, options[], done, result? }` where `result` is
   `{ light: green|yellow|red, heading, reasons[], doNow[], watchFor[], howToWatch[], doctor }`.
4. **Gates (server and app both enforce):**
   - The urgent backstop (`hasUrgentWords`) runs on the phone before anything is sent; a hit is red at
     once with the existing emergency result, exactly as today. The function is never called for it.
   - A non-red result before four answered questions is refused: the server asks the model once more
     to continue; if it still ends early, the app shows the turn without the result and carries on.
   - Any result line containing a dose pattern (a number followed by mg, ml, tablet(s), goli, बार…) is
     dropped; a result left with no `doNow` gets the existing practice-copy lines for its light.
   - The weather is given to the model, which is told to weigh heat with reduced drinking; the
     practice engine's fixed heat point is not reapplied to AI answers (controller: free answers
     cannot be matched to "drinking less" reliably).
5. **App engine:** `AiEngine implements CareEngine`. `start()` is local (same opening as today, no
   network). `reply()` runs the backstop, then calls the function through `supabase.functions.invoke`
   with a 40 s timeout. (The function's own worst case is about 35 s: 5 s for the sign-in check, then
   up to two Gemini calls of 15 s each, so the app must wait longer than that.) Whether anyone is
   signed in is read from the saved session with no network, and renewing the token gets its own 5 s
   limit inside the 40 s, so a failure with no signal shows quickly. A failed call throws, which the
   chat already shows as "couldn't send, try again" with a Retry. `answered` counts the person's replies after the complaint; `expected` is 8
   (for the progress line only).
6. **Choosing the engine:** Settings gets "Smart chat (AI)". Unset means off, with consent asked
   first: the first time a chat would use it, a sheet explains that the conversation and the family
   member's health details go to Google's Gemini to be understood, that the name is taken out, and
   that the choice applies to everyone in the family, with "Allow" and "Use the practice chat".
   Nothing is sent before an answer. The answer is saved (`aiChat` = on/off) and the switch changes
   it later. Off, unset, or no sign-in session means the practice engine. AI check-ins are stored
   with `practice = 0`, and an unfinished one is resumed only while the smart chat is chosen, so
   switching it off stops all sending at once.
7. **Resume:** an unfinished AI check-in is resumed without calling the network: the last stored
   assistant message and its options are shown, and the next reply sends the whole stored transcript.
   (`CareEngine` gains an optional `resume(ctx, stored)`; the practice engine keeps replaying.)
8. **Labels:** an AI result is tagged "AI suggestion — not a medical assessment" where practice ones say
   "Practice result"; the PDF says the same. The chat banner says "Smart chat by AI — not a doctor".

## Non-goals

Voice, streaming replies, images, long-term server memory, server-side storage of health data,
paying for or rate-limiting beyond the Supabase sign-in, other providers (the seam allows them later).

## Constraints

- The key is read only from `Deno.env.get('GEMINI_API_KEY')`; it never appears in the repo, the app, logs
  or responses. A missing key returns 503 and the app shows the normal "try again".
- Function source lives in the repo at `supabase/functions/care-chat/`; its pure logic (prompt building,
  validation, gates) is a plain TypeScript module with no Deno APIs so Jest can test it.
- Everything else from the base spec holds: no dose advice, plain words, Android only.

## Approaches

- **Chosen: Supabase Edge Function proxy.** Uses the project the app already signs in with; the key stays
  server-side; sign-in gates abuse. Costs one deploy and a network round trip per reply.
- Key in the app (rejected): anyone can extract it from the APK.
- A separate Render/Express server (the base spec's phase-2 idea): more moving parts, another host to run,
  no advantage for a demo.
