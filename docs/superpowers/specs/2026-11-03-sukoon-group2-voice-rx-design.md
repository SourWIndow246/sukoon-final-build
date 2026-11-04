# Sukoon group 2: voice and prescription reading (design)

Date: 2026-11-03. Builds on the AI chat design (`2026-10-31-sukoon-ai-chat-design.md`) and the
group 1 limit (`2026-11-03-sukoon-group1-safety-polish-design.md`). The user answered the open
questions before sleeping and approved building without a separate design review; calls marked
(controller) are mine, recorded here for the morning review.

## Intent

Many parents will not type. Sukoon should be able to read its questions aloud and take spoken
answers, in Hindi and English. A photo of the doctor's prescription should fill in the form, so
adding one is a photo and a check rather than a page of typing.

## Decided by the user

- Read aloud: a speaker button on each Sukoon message, plus a Settings switch that reads every new
  question aloud by itself.
- Voice typing: Google's speech service is fine, even though the audio goes to Google and Hindi needs
  internet on most phones.
- Prescription reading: yes, through Gemini, with a one-time consent step. The person checks what was
  read before anything is saved.

## Behaviour

### Read aloud (expo-speech, on the phone)

1. Each Sukoon bubble in the chat gets a small speaker button (label "Read aloud"; "Stop reading" while
   speaking). Tapping it reads that message; tapping it again, or another bubble's button, stops it.
2. The voice follows the message's script: Devanagari text uses `hi-IN`; Latin text (English and
   Hinglish) uses `en-IN`, which reads Hinglish words far better than a Hindi voice reading Latin
   letters. (controller)
3. Settings → "Read questions aloud" (key `readAloud`, off by default). On: each new Sukoon message is
   read once when it arrives. A restored thread is not read again (the same rule as the screen-reader
   announcements). With TalkBack on, nothing is read automatically, so the two never talk over each other.
   (controller)
4. Speech stops when the chat screen closes, or when the person starts voice typing. (Typing does not stop it: a ruling made while building, so a question can be heard while the answer is typed.)
5. If the phone has no voice for the language, the button shows a toast: "This phone has no Hindi
   voice. You can add one in Android's text-to-speech settings." (controller)

### Voice typing (expo-speech-recognition, Google's service)

6. The composer gets a mic button next to Send, shown only when the phone has a recogniser. Tap it to
   start; what is heard fills the text box as it comes in; tap again (or stay quiet) to stop. **It never
   sends by itself.** The person reads it, fixes it if needed, and taps Send, so a misheard word is never
   an answer. (controller: safety over speed)
7. The recognition language follows the chat language: Hindi → `hi-IN` (Devanagari text); English and
   Hinglish → `en-IN` (Latin text, matching how a Hinglish chat is written). (controller)
8. Permission: Android's microphone permission is asked the first time the mic is tapped. If it is
   refused, the toast "Sukoon needs the microphone for voice typing. You can allow it in Settings." The
   image picker keeps `microphonePermission: false`; only the speech plugin adds RECORD_AUDIO.
9. Privacy line in Settings, under a new "Voice" section next to Read aloud: "Voice typing uses Google's
   speech service, so what you say is sent to Google to be turned into text." The first time the mic is
   used, the same line shows as a toast. (controller)
10. The urgent backstop runs on the sent text exactly as for typed text.

### Prescription reading (Gemini, through a new `read-prescription` function)

11. **Consent.** The first time someone taps "Read this prescription", a sheet explains: "To read the
    prescription, Sukoon sends the photo to Google's Gemini AI. Prescriptions often show the patient's
    name and the doctor's. Sukoon keeps nothing on its server. You can change this in Settings." Buttons
    "Allow" and "I'll type it myself". Saved as `rxReading` = on/off; a switch in the Smart chat section
    of Settings changes it later.
12. **The button.** In the prescription form, once a photo is attached and reading is reachable (a
    Supabase client, a saved sign-in, not resting after the daily limit), a "Read this prescription"
    button appears under the photo. While it works: "Reading…", with the rest of the form still usable.
13. **The photo sent.** Resized on the phone to at most 1600 px on the long side, JPEG quality 0.7
    (expo-image-manipulator), sent as base64. The saved photo itself is unchanged.
14. **The server.** A new Edge Function `read-prescription`, deployed with the same in-code sign-in
    check as care-chat. Each read counts as one reply against the same daily limit of 30 (`use_ai_reply()`),
    429 `daily limit` when used up. Body limit 3 MB; one Gemini call with a 20 s timeout, no retry. It asks
    for JSON `{ doctor, visitDate, medicines[] }` and is told to return medicine **names only** (no
    strengths, doses, timings), never the patient's name, and empty values for anything it cannot read.
15. **Filters (server and app).** Each medicine is cut at its first digit or dose word ("Dolo 650 1-0-1"
    → "Dolo"), trimmed, dropped if empty or longer than 60 characters, de-duplicated, at most 15. The
    doctor is clipped to 80 characters, and a line that looks like a dose is dropped. `visitDate` must
    be a real date in `YYYY-MM-DD` that is not in the future, or it is dropped. (controller)
16. **Filling the form.** Only empty fields are filled: the doctor if the field is blank, the date if
    blank (shown as DD/MM/YYYY), and medicines added as tags unless they are already there. Nothing the
    person typed is replaced. A notice under the button: "Check what was read before you save." On
    failure: "Couldn't read it. You can type it in." At the limit: the group 1 resting line.
17. Nothing is stored until the person taps Save, exactly as today.

## Non-goals

Auto-sending voice answers; reading a whole conversation aloud in one go; on-device OCR; reading
anything other than the medicine names, the doctor and the date (no notes, no doses); a separate limit for
prescription reads.

## Constraints

- Native modules added: `expo-speech`, `expo-speech-recognition` (58.0.0, the community module with
  Expo's config plugin), `expo-image-manipulator`. A prebuild is needed.
- `GEMINI_API_KEY` stays server-side; nothing logs the photo, the text or a key.
- No dose advice anywhere, including in what is read from a prescription.

## Approaches

- **Chosen: phone speech services plus a second Edge Function for reading.** Read-aloud is free and
  works offline. Voice typing uses the phone's own Google recogniser, with no audio passing through our
  server. Reading a prescription reuses the Gemini key and the sign-in and limit plumbing.
- Send audio to Gemini for transcription (rejected): slower, costs quota per answer, and needs a recording
  pipeline.
- On-device OCR (ML Kit text recognition) (rejected for now): free and private, but it returns raw text,
  and pulling a doctor, date and medicine names from it reliably is the hard part Gemini does well.
- Reading through `care-chat` (rejected): one function with two jobs and two body limits; a separate
  function keeps each one small and testable.
