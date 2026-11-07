# Sukoon — phone feedback round (design)

Four changes the user asked for after seeing the all-groups preview, on 2026-11-04. Branch
`group5-phone-feedback`, stacked on `group3-family-backup-demo` (PR #6).

## 1. Danger (red) comes later in the smart chat

**Why:** the smart chat said "danger" very early. The AI's instructions said to go red "at any
time, even after one answer" whenever it was "seriously worried", so it often went red on the first
or second answer for symptoms that only *might* be serious.

**Decided by the user:** ask at least 4 questions before red, unless there is a clear emergency.

**Already true and unchanged:** a clear emergency in the person's own words ("can't breathe",
"behosh hai", a seizure, poisoning…) goes red on the phone at once and is never sent
(`hasUrgentWords` in `AiEngine.reply`). The practice chat is unchanged.

**Change (server, `supabase/functions/_shared/careChat.ts`, deployed as care-chat v4):**
- The prompt's red rule becomes: red at once only when an emergency warning sign is clearly present
  in what the person said; a symptom that could be serious is a reason to ask more, not to finish.
  Before 4 answers, red only for a clear warning sign; after 4, red when seriously worried.
- A red before `MIN_ANSWERS` (4) gets a second look: the model is asked once more with a nudge
  ("only give red now if an emergency warning sign is clearly present in their answers; otherwise
  ask the next most useful question"). If it says red again, red stands. If it asks a question, that
  question is shown. If the second look fails or is unusable, the first red stands — a red is never
  lost to a failure.
- Red at or after 4 answers is kept as today, with no second look.

**Cost:** one extra model call, only for an early red.

## 2. The disclaimer becomes a first-run popup

**Decided by the user:** remove "Sukoon is not a medical device… In an emergency call 112." from
the chat and show it as a popup, only the first time.

**Change:**
- The first-run "Before you start" page (`app/consent.tsx`) already shows this sentence once, before
  sign-in. It becomes a popup: a card centred over a dimmed background, with the same
  "I understand" button and the same once-only record (`consentAt`). Nothing about who sees it or
  when changes.
- The disclaimer line is removed from the bottom of the chat and the result screen.
- **My call:** it stays in the doctor's PDF (a document that leaves the app) and in
  Settings → About (somewhere to read it again).

## 3. A speaker switch at the top of the chat

**Decided by the user:** a small speaker icon at the top of the chat, off by default. When on,
each new message from Sukoon is read aloud. It replaces the Settings switch, and the speaker next
to each message goes away.

**Change:**
- `ChatHeader` gets a speaker toggle (muted icon when off, speaker icon when on; label
  "Read messages aloud", accessibility state checked/unchecked).
- It keeps the existing `readAloud` setting, so the choice is remembered (**my call**); a fresh
  install starts off.
- Turning it on reads the latest message from Sukoon at once, so the person hears that it works
  (**my call**). Turning it off stops any reading.
- The per-message speaker buttons and the Settings switch are removed. The Voice section in
  Settings keeps its note about where voice typing goes.
- Screen readers: as today, nothing is read by itself while TalkBack is on.

## 4. The family tree as a flowchart

**Decided by the user:** top to bottom, eldest at the top, lines from parents down to children.

**Change:**
- A pure layout, `treeLayout(members, size)` in `src/family/treeLayout.ts`, gives each person a box
  position and gives the lines. Boxes in a generation sit side by side; children sit under their
  parents (ordered by where their parents are); each family's lines go down from the parents to a
  shared bar and down again to each child. The drawing is centred and scrolls sideways if wide.
- Generations: as today, except that someone with no parents in the app but with children
  (e.g. Mummy) sits one row above their youngest-generation child, next to their partner, not in the
  eldest row.
- Lines are drawn with `react-native-svg` (already installed); boxes are buttons that open the
  person's page. Each box shows the name, the relation and, on one short line, the family-history
  conditions they carry (kept for the bloodline story in the demo); its spoken label adds
  "child of …".
- Easy reading makes the boxes bigger.
- The per-generation headings go (the chart replaces them).

## Not changing

The practice chat, the urgent-word list, PDF contents, who must consent and when.
