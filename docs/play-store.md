# Publishing Sukoon on Google Play

What is ready in the app, what only you can do, and draft answers for every Play Console form. Rules
checked on 6 November 2026; Google changes them often, so read each form's own help text as you go.

## Ready in the app

| Play requirement | Where |
|---|---|
| Permanent package name | `in.sukoon.app` (app.json). Preview installs (`in.sukoon.finalbuild`) become a separate app: move data with a backup and restore. |
| Version | 2.0.0, versionCode 16. Raise `versionCode` by at least 1 for every upload. |
| Target Android 16 (API 36), needed from 31 Aug 2026 | Expo SDK 58 / React Native already target 36. |
| Signed AAB, not APK | `scripts\build-apk.ps1 -Bundle -Prebuild` (needs your upload key, below). |
| Delete account inside the app | Settings → Your account → Delete my account (server function `delete-account`). |
| Account deletion web page | https://sourwindow246.github.io/sukoon-privacy/delete-account.html |
| Privacy policy | https://sourwindow246.github.io/sukoon-privacy/ (also linked in Settings → Your account) |
| Report AI-written replies | "Report a reply" on the smart chat's notice; opens email to lifesigns.comms@gmail.com. |
| No pretend payments | The Plus demo switch and paywall are gone; everything is free. |
| No development permissions | `SYSTEM_ALERT_WINDOW` is blocked. |
| Health disclaimer | "Not a doctor" on every chat, result and the first-run disclaimer. |

## Only you can do these

1. **Play Console account**: https://play.google.com/console/signup. One-time US$25 fee and identity
   verification (usually 1–3 days). Choose a *personal* account unless you have a registered business.
2. **Your upload key**, once, on your computer:
   ```
   powershell -ExecutionPolicy Bypass -File scripts\make-upload-key.ps1
   ```
   It asks for a password only you know and saves `%USERPROFILE%\.sukoon\upload-key.jks` and
   `upload-signing.properties`. Back both up privately. Never commit them or paste them anywhere.
   When Play Console asks, keep **Play App Signing** on (Google holds the app signing key; yours only
   proves uploads are yours, and can be reset if lost).
3. **Build the bundle**:
   ```
   powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1 -Bundle -Prebuild
   ```
   Upload `releases\Sukoon-2.0.0.aab`. Afterwards run `git checkout -- package.json` (prebuild edits it).
4. **Closed test**: new personal accounts need at least **12 testers opted in for 14 days in a row**
   before production. Create a closed testing track, add testers' Gmail addresses (or a Google Group),
   share the opt-in link, and ask them to keep the app installed and open it now and then.
5. **Fill in the forms** below, then apply for production. Review usually takes a few days.
6. **Before real users arrive** (see "Server" below): deploy the server functions that no longer ask Gemini, and set up an email
   sender for sign-in codes.

### Google sign-in setup
Outside the code, the developer must do these once. It costs nothing: Google sign-in and Supabase's
Google provider are both free.

1. **Google Cloud Console → APIs & Services → Credentials.** Set up the consent screen as
   "External", with app name Sukoon, a support email, and the privacy policy URL
   https://sourwindow246.github.io/sukoon-privacy/. Then create:
   - One **Web application** OAuth client. Its client id goes in `.env` as
     `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and in Supabase. Its client secret goes only into Supabase.
   - **Android** OAuth clients, one per package name and signing certificate SHA-1:
     `in.sukoon.app` with the upload key's SHA-1, and again with Play App Signing's SHA-1 (Play
     Console → Test and release → App integrity); and `in.sukoon.finalbuild` (preview builds) with the
     debug keystore's SHA-1. The upload key's SHA-1 (public, it is in every signed file) is
     `A1:AB:E6:3D:39:57:59:4D:EB:95:05:F7:B2:A8:5F:53:BA:11:A2:48`. It covers the official APK on GitHub. Get a SHA-1 with `keytool -list -v -keystore <file> -alias <alias>`.
     Never share the key file or its passwords.
2. **Supabase dashboard → Authentication → Sign In / Providers → Google.** Enable it. Client ID = the
   Web client id, and add the Android client ids to the same comma-separated list ("Authorized Client
   IDs"). Client Secret = the Web client's secret. Leave "Skip nonce check" off.

3. **Google Auth Platform → Audience.** The publishing status must be "In production". While it says
   "Testing", only the test users listed there can sign in.

## The official APK on GitHub

```
powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1 -Release -Prebuild
```

It makes `releases\Sukoon-<version>.apk`, signed with your upload key, and refuses a debug-signed one.
Attach that file to the GitHub release. Because Google re-signs Play Store installs with its own key,
someone who installed the GitHub APK must make a backup, uninstall and restore to move to the Play Store
version. The same goes for older previews, which were signed with the debug key.

## Server, before going public

- **Gemini is off** unless the Supabase secret `GEMINI_ENABLED` is `on`. Google's free terms do not allow
  health data, so turn it on only with a paid key, after adding Gemini back to the privacy policy
  (sections 3 and 4) and the in-app consent. `GEMINI_API_KEY` can be removed; it is not used.
- **Groq free tier**: each Groq model has its own free limit, shared by the whole app: about
  **100 requests** and 200,000 tokens a day, and 8,000 tokens a minute. (The live log counted down from
  100 on 24 December 2026, and console.groq.com/docs/rate-limits shows the same figure; it was 1,000 in
  November.) The requests now run out first: each smart reply takes one, and one or two more when it has
  to be asked again. The smart chat asks `openai/gpt-oss-120b`, then `openai/gpt-oss-20b` when the big
  one is busy or out of free tokens, so it has two of these limits. Groq caches the part of each
  request that repeats (the instructions and the conversation so far), and cached tokens do not count
  against the daily limit. It helps most while a check-in keeps the same language and has at most 40
  messages. The phone works out the language again from each answer: a Roman answer with none of the
  app's Hindi words (such as "fever", "Thoda sa" or "Not sure") switches a Hinglish check-in to
  English until a later answer has one, and each switch costs some of the cache. After 40 messages the
  oldest ones drop, so only the instructions are still reused. Estimates, until real figures come in:
  - one smart reply: about 1,700–2,000 tokens without the cache, and a few hundred with it;
  - a check-in (6–8 replies): so roughly **12–16 check-ins a day per model**, or about 25–30 a day across
    both, for everyone who uses the app together.

  Groq counts a whole request when it arrives and gives the cached part back afterwards, so several
  replies at the same moment can still hit the per-minute limit. Each person can still use 30 smart
  replies a day. The care-chat logs give the real numbers for every reply Groq answers, without
  anything from the chat: `groq openai/gpt-oss-120b ok in=1480 cached=1280 out=342
  requests_left_today=87 tokens_left_this_minute=6100` (Supabase → Edge Functions → care-chat → Logs).
  When a limit runs out the log shows `429 rate_limit_exceeded`, Groq's short error type (`limit=…`)
  and how long Groq says to wait (`retry_after=…s`); a wait of more than a minute means the day's limit
  is used up. When every model is out, the app offers the practice check-in instead. Watch the Groq
  console; it is the first thing to pay for.
- **The small model makes triage decisions** when the big one is out: its questions and its green,
  yellow or red go to the person, through the same safety checks (no doses, at least 4 answers before
  green or yellow). A red gets its second look only from the model that gave it. The logs show how
  much of the traffic it carries (`groq openai/gpt-oss-20b ok …`). Before real users arrive, try a
  few sample-family check-ins on it: leave `GEMINI_ENABLED` unset (otherwise Gemini quietly answers any
  turn the small model cannot), set `GROQ_MODEL=openai/gpt-oss-20b` for the test, then remove it.
- **Groq settings** (Supabase secrets, all optional): `GROQ_FALLBACK_MODELS=none` stops the chat
  asking the small model; a comma list names other ones. `GROQ_MODEL` changes the main chat model,
  and `none` turns Groq off for the chat. Prescription photos use `GROQ_VISION_MODEL` (`none` turns
  Groq off for them; Groq has only one model that reads photos, so there is no fallback unless
  `GROQ_VISION_FALLBACK_MODELS` names one). Removing `GROQ_API_KEY` stops both.
- **Sign-in emails**: Supabase's built-in email sender is for testing and allows only a few emails an
  hour. Before testers start, add your own SMTP sender in Supabase → Authentication → Emails (several
  providers have a free tier).
- **Supabase free plan** pauses a project after a week with no activity; the closed test keeps it busy.

## Draft answers for Play Console

### App details
- **App name** (30 max): `Sukoon – Family Health Helper`
- **Short description** (80 max): `Know how worried to be when family is unwell. Hindi, Hinglish or English.`
- **Category**: Medical (or Health & Fitness). **Tags**: health, family.
- **Contact email**: lifesigns.comms@gmail.com. **Privacy policy**: the URL above.
- **Full description** (draft):

  > When someone at home feels unwell, Sukoon helps you work out how worried to be and what to do next.
  >
  > • A calm chat asks one simple question at a time, emergency signs first, and ends with a clear
  >   traffic light: care at home, see a doctor soon, or get urgent help now (call 112 / 108).
  > • In Hindi, Hinglish or English, with voice typing and read-aloud.
  > • Keep your family's health story in one place: conditions, allergies, medicines, past check-ins
  >   and prescriptions, with a PDF to show your doctor.
  > • Private by design: your family's details stay on your phone, encrypted. The optional smart chat
  >   removes names before anything is sent.
  > • Free. No ads.
  >
  > Sukoon is not a doctor and does not diagnose. In an emergency, call 112 or go to the nearest
  > hospital.

### Data safety
- Does the app collect or share user data? **Yes.** Is all data encrypted in transit? **Yes.**
  Can users request deletion? **Yes** (in the app, and the deletion page URL).
- Collected (sent off the phone), none of it shared for advertising or sold:

| Data type | Required? | Why | Notes |
|---|---|---|---|
| Personal info → Email address | Required | Account management | For sign-in (email code or Google). |
| Personal info → Name | Optional | Account management | Only when signing in with Google; Google shares it at sign-in. |
| Health and fitness → Health info | Optional | App functionality | Smart chat and prescription reading, only after consent; sent to Groq as a service provider. |
| Messages → Other in-app messages (or App activity → Other user-generated content) | Optional | App functionality | The chat conversation, for the smart chat. |
| Photos and videos → Photos | Optional | App functionality | Prescription photos, only when the person asks Sukoon to read one. |
| Location → Approximate location | Optional | App functionality | Only when local weather is on; sent to Open-Meteo, not stored. |
| App activity → Other actions | Required | App functionality | Daily count of smart replies, for the free daily limit. |

- Not collected by the app: voice (Android's own speech service turns it into text), contacts,
  files, device IDs, analytics, crash data.

### Health apps declaration
- Sukoon offers **symptom guidance / triage suggestions** and **personal health records**. It does not
  diagnose, treat, or connect to medical devices, and says so on every chat and result.
- It does not use Health Connect.
- Answer the regulatory questions honestly: Sukoon is not registered as a medical device. If Play asks
  for proof of clearance for any feature, the safe path is to describe it as general wellness and
  triage guidance with a disclaimer, which is what the app shows.

### Other forms
- **Target audience**: 18 and over. Not designed for children.
- **Content rating** (IARC questionnaire): no violence, sexual content, gambling or user-to-user
  sharing; mentions health topics. Expect a rating of "Everyone" / "3+" with no special descriptors.
- **Ads**: No ads. **News app**: No. **Government app**: No. **Financial features**: None.
- **App access**: reviewers can sign in with Google or with an emailed code. Give reviewers a way in: a test email address you
  control, with instructions to ask you for the code, or a reviewer account if Play asks for one.
- **AI-generated content**: say the app uses AI to suggest triage questions and results, with in-app
  reporting ("Report a reply") and safety filters that block medicine doses.

### Store graphics
All in `docs/store/`, ready to upload:
- App icon 512×512: `icon-512.png`.
- Feature graphic 1024×500: `feature-graphic.png`, in the look of version 2.0.
- Phone screenshots 1080×1920: `screenshot-1.png` to `screenshot-7.png` (Home, a chat, an urgent result, the
  family tree, a Hinglish chat, the tree in Hindi, History). The family and every check-in in them are made up.
