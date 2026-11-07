# Sukoon groups 3 and 4: bloodline, doctor feedback, backup, demo kit (design)

Date: 2026-11-03. The user answered the open questions before sleeping and approved building without
a separate design review. Calls marked (controller) are mine, listed for the morning review.

## Decided by the user

- Bloodline: a warning when **any** blood relative (parent, grandparent, sibling) has the condition. A
  soft note on the member page, and the AI chat is told.
- Doctor feedback: **a button on the result only** ("What did the doctor say?"), no reminder card.
  The answer shows in History and the PDF.
- Backup: a password-encrypted file through the share sheet; restoring asks for the same password.
- Demo kit: "Load sample family" in Settings (fictional Dadaji, Dadi, Papa, Mummy and a child, with past
  check-ins), removable in one tap, never touching real members. A 2-minute demo script; no deck.

## What exists today

`src/domain/family.ts` already walks ancestors (`ancestorFlags`), and the member dashboard shows a
"Family history: watch for early signs of …" banner from ancestors' **"runs in the family" flags** only.
`familyLayers` lays the family out in generations but no screen uses it. The AI chat is sent only the
member's own flags.

## Group 3a: bloodline

1. **Who counts:** parents and every ancestor above them (as today), plus **siblings**: anyone who shares
   at least one parent with the member. (controller: half-siblings count, since they share blood.)
2. **What counts:** a relative's "runs in the family" flags, as today, **and their own conditions when a
   condition is one of the family-history conditions** (diabetes, hypertension, heart disease, thyroid,
   cancer, mental health), matched without regard to capitals, with a few common spellings: "BP", "high
   BP", "blood pressure" → hypertension; "sugar" → diabetes; "heart" → heart disease. A broken arm on
   Dadaji is not family history. (controller)
3. **The note** keeps today's wording and lists the relatives by name on the phone: "Family history:
   watch for early signs of diabetes (Dadaji, Papa)".
4. **The AI chat** gets the same conditions as `familyFlags` entries labelled by **kin worked out from
   the tree** (parent, grandparent, great-grandparent, sibling), never by name and never by the
   relation the family typed: e.g. `diabetes (parent, sibling)`. (controller; changed after review: the
   typed relation is from the account holder's side and can hold a name, so "Grandfather" could be
   sent for Papa's own father, or "Sunita ki saas" with a name in it.) The member's own flags stay as
   they are.
5. **Family tree screen** (`/family-tree`, from a "Family tree" button on the Family tab): generations from
   `familyLayers`, oldest first, each person a tappable card (face, name, relation) with the
   family-history conditions they carry as small chips, and "Child of Dadaji and Dadi" under anyone with
   parents in the app. No drawn lines. (controller: lines do not fit a phone width.) Tapping opens the
   member page.

## Group 3b: doctor feedback

6. On a finished result (yellow, red or green), a **"What did the doctor say?"** button below the actions.
   A sheet offers four answers: "Agreed with Sukoon", "More serious than Sukoon said", "Less serious than
   Sukoon said", "Didn't see a doctor", plus an optional note (up to 300 characters, "Anything the doctor
   said, in your words"). Save and Cancel.
7. Saved on the check-in: migration v4 adds `doctor_verdict` TEXT (`agreed|more|less|none`), `doctor_note`
   TEXT and `doctor_at` TEXT to `checkins`. It can be changed; the button then reads "Doctor said: Agreed
   · Change".
8. **History** shows one more line on that row ("Doctor: agreed with Sukoon"). **The PDF** adds "What the
   doctor said" to that check-in's section, with the note. The note is free text and is never sent to the AI.
9. No numbers or scores are made from it in this group. (controller)

## Group 3c: backup

10. Settings → **Backup** section with "Back up this phone" and "Restore a backup".
11. **Back up:** the person picks a password (at least 8 characters, typed twice), with the warning: "If you
    forget this password, the backup cannot be opened. Sukoon cannot recover it." The file holds every
    family member, check-in, message and prescription of this account, **with prescription photos**, and
    the settings that describe the family (Plus, language, easy reading, appearance, weather, AI choices);
    never `reportFiles` or `aiRestDay`. It is shared through the share sheet as
    `Sukoon-backup-YYYY-MM-DD.sukoon`.
12. **Encryption:** AES-256-GCM with a key from PBKDF2-SHA256 (210,000 iterations, 16-byte random salt,
    12-byte random nonce), using the audited pure-JS `@noble/ciphers` and `@noble/hashes`. The envelope is
    JSON: `{ format: 'sukoon-backup', version: 1, kdf, salt, nonce, data }`, all base64. A "Locking your
    backup…" state covers the few seconds the key takes. (controller)
13. **Restore:** pick the file (expo-document-picker), type the password. A wrong password or a damaged
    file says "That password doesn't open this backup." and changes nothing. With the right password, a
    sheet asks to type **RESTORE** (the same pattern as deleting a check-in) because it **replaces**
    everything on this phone for this account. It is all written in one transaction; photos are written
    to the account's photo folder first, and the old photos are swept after it commits.
14. A backup from a newer format version is refused with "This backup is from a newer Sukoon."

## Group 4a: sample family

15. Settings → **Demo** section: "Load sample family" adds five fictional people: Dadaji (78, diabetes,
    hypertension), Dadi (74, thyroid), Papa (52, child of Dadaji and Dadi, hypertension), Mummy (48) and
    Aarav (12, child of Papa and Mummy). Each has a face, and there are four finished practice check-ins
    spread over the last two weeks (a green cough for Aarav, a yellow dizziness for Dadaji, a red chest
    pain for Papa marked "Agreed with Sukoon", a green headache for Mummy) and one prescription for Dadaji
    (no photo). Sample data is never sent anywhere when loaded.
16. Sample ids all start with `sample-`, which no real id can (real ids are UUIDs), so "Remove sample
    family" deletes exactly those rows and nothing else. While it is loaded, the button reads "Remove
    sample family".
17. The free plan's 5 places apply: if there is not room for 5, "The sample family needs 5 free places.
    Turn on Plus in Settings, or remove someone first." (controller)

## Group 4b: demo script

18. `docs/demo-script.md`: a 2-minute spoken walkthrough using the sample family: the family screen and
    tree, a Hinglish check-in with voice and read-aloud, a red result and its 112 button, the doctor
    feedback, the PDF, then easy reading and dark mode. It also has a setup checklist (sample family
    loaded, smart chat allowed, internet on, volume up).

## Non-goals

Cloud backup, automatic backups, merging a backup into existing data, statistics from doctor feedback,
editing sample data separately from real data.

## Approaches

- **Backup, chosen:** an encrypted file the person keeps where they like (Drive, WhatsApp to themself).
  No server holds health data, which keeps the app's "stays on your phone" promise. Rejected: a Supabase
  table of encrypted blobs (a server copy, and a key to manage); plain JSON export (health data in the
  clear on a shared drive).
- **Crypto library, chosen:** `@noble/ciphers` and `@noble/hashes`: pure JS, audited, no native build.
  Rejected: `react-native-quick-crypto` (a heavy native module for one feature).
- **Doctor feedback storage, chosen:** columns on `checkins` (one answer per check-in). Rejected: a
  separate table (no second answer to hold).
