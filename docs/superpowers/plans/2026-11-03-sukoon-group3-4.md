# Sukoon groups 3 and 4 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bloodline across ancestors and siblings, a family tree, doctor feedback, an encrypted backup, a sample family and a demo script.

**Architecture:** Pure domain functions in `src/domain/family.ts`; schema v4 for feedback; `src/backup/` for the envelope (pure crypto) and the account snapshot (db); `src/demo/sampleFamily.ts` for seeding. UI in the existing result, history, settings and family screens.

**Tech Stack:** Expo SDK 58, expo-sqlite (SQLCipher), @noble/ciphers + @noble/hashes, expo-document-picker, expo-sharing, expo-file-system.

**Spec:** `docs/superpowers/specs/2026-11-03-sukoon-group3-4-family-backup-demo-design.md`

## Global Constraints

- Family-history conditions: `FAMILY_FLAGS` (diabetes, hypertension, heart disease, thyroid, cancer, mental health) plus synonyms: bp / high bp / blood pressure / high blood pressure → hypertension; sugar → diabetes; heart / heart problem → heart disease; thyroid problem → thyroid.
- The AI is sent relations, never names.
- Doctor verdicts: `agreed | more | less | none`, labels "Agreed with Sukoon", "More serious than Sukoon said", "Less serious than Sukoon said", "Didn't see a doctor"; note ≤ 300 chars.
- Backup: PBKDF2-SHA256 210,000 iterations, 16-byte salt, AES-256-GCM 12-byte nonce; envelope `{ format: 'sukoon-backup', version: 1, kdf: 'pbkdf2-sha256', iterations, salt, nonce, data }`; file `Sukoon-backup-YYYY-MM-DD.sukoon`; password ≥ 8 chars; restore confirmation word `RESTORE`.
- Sample ids start with `sample-`; five members; needs 5 free places on the free plan.

## Review Focus

- A restore whose JSON parses but is missing a table or has a member with no id must change nothing. Test in Task 5.
- A restore with photos where writing a photo fails must leave the old data intact. Test in Task 5.
- A sibling who is also listed as a parent (a damaged tree) must not loop or double-count. Test in Task 1.
- Removing the sample family when a real member was linked to a sample parent must keep the real member and drop only the link. Test in Task 6.
- Doctor feedback on a practice check-in must still show "Practice result" and never be sent to the AI. Test in Task 4.

---

### Task 1: Blood relatives and family conditions

**Files:** Modify `src/domain/family.ts`, `src/member/dashboard/loadDashboard.ts`; Test `tests/domain/family.test.ts`.
**Interfaces:** Produces `familyCondition(raw: string): string | null`; `bloodRelativeHistory(id: string, members: Member[]): AncestorFlag[]` where `AncestorFlag` gains `relation: string` (the relative's relation, or 'sibling' for an unset sibling).

- [ ] Tests: a grandparent's flag and a grandparent's condition "Sugar" both appear as diabetes; a sibling (shares one parent) with "High BP" appears as hypertension with relation 'sibling' when theirs is empty; a cousin does not; a condition "Broken arm" does not; a loop does not hang; the member's own conditions are not listed.
- [ ] Implement; the dashboard uses it; tests pass; commit.

### Task 2: Family history for the AI

**Files:** Modify `src/engine/CareEngine.ts` (`CareContext.familyHistory?: string[]`), `src/chat/careSession.ts` (fill it from `bloodRelativeHistory` when a check-in begins or resumes), `src/ai/AiEngine.ts` (`toProfile` appends `"<condition> (<relations>)"` to `familyFlags`); Test `tests/ai/aiEngine.test.ts` additions.
- [ ] Tests: a request for Papa with a diabetic Dadaji carries `diabetes (Dadaji)` in `familyFlags` and never the name; with no relatives the flags are unchanged.
- [ ] Implement; commit.

### Task 3: Family tree screen

**Files:** Create `app/family-tree.tsx`, `src/family/FamilyTree.tsx`; Modify the Family tab screen to add a "Family tree" button. Test `tests/screens/familyTree.test.tsx`.
- [ ] Tests: generations in order with the headings "Oldest generation", "Next generation", …; "Child of Dadaji and Dadi"; chips for carried conditions; tapping a card opens `/member/<id>`; an empty family says "Add family members to see your family tree."
- [ ] Implement (use `familyLayers`); commit.

### Task 4: Doctor feedback

**Files:** Modify `src/db/migrations.ts` (v4: three `ALTER TABLE checkins ADD COLUMN` statements), `src/db/checkins.ts` (`doctorFeedback: DoctorFeedback | null` on `Checkin`; `setDoctorFeedback(db, id, feedback)`), Create `src/result/DoctorFeedbackSheet.tsx`, Modify `src/result/ResultView.tsx`, the History row, `src/export/pdf.ts`. Tests in `tests/db/checkins.test.ts`, `tests/screens/result.test.tsx`, `tests/screens/history.test.tsx`, `tests/export/pdf.test.ts`.
**Interfaces:** `type DoctorFeedback = { verdict: 'agreed' | 'more' | 'less' | 'none'; note: string; at: string }`.
- [ ] Tests: migration adds the columns to an existing v3 database; save and read back; the button opens the sheet; Save stores and the button reads "Doctor said: Agreed with Sukoon · Change"; the note is clipped to 300; History shows "Doctor: agreed with Sukoon"; the PDF has "What the doctor said"; the note never appears in any AI request.
- [ ] Implement; commit.

### Task 5: Encrypted backup and restore

**Files:** Create `src/backup/envelope.ts` (pure: `seal(json, password, random?)`, `open(text, password)`), `src/backup/snapshot.ts` (`takeSnapshot(db, userId)`, `restoreSnapshot(db, userId, snapshot)`), `src/settings/BackupSection.tsx`, `src/backup/backupCopy.ts`; install `@noble/ciphers`, `@noble/hashes`, `expo-document-picker`. Tests `tests/backup/envelope.test.ts`, `tests/backup/snapshot.test.ts`, `tests/settings/backupSection.test.tsx`.
- [ ] Tests: seal → open round-trips; a wrong password, a changed byte, a newer version and a non-backup file each throw a typed error (`BackupError` with `reason: 'password' | 'damaged' | 'newer'`); snapshot holds members, links, check-ins, messages, prescriptions (photos as base64) and only the allowed settings; restore replaces everything in one transaction; a bad snapshot changes nothing; a photo write failure changes nothing; the UI requires 8+ chars typed twice, shows the warning, and restore asks for RESTORE.
- [ ] Implement; commit.

### Task 6: Sample family

**Files:** Create `src/demo/sampleFamily.ts` (`loadSampleFamily(db, now)`, `removeSampleFamily(db)`, `hasSampleFamily(db)`), `src/settings/DemoSection.tsx`. Tests `tests/demo/sampleFamily.test.ts`, `tests/settings/demoSection.test.tsx`.
- [ ] Tests: loads five members with the spec's ages, links and conditions, four finished practice check-ins (green, yellow, red with doctor feedback 'agreed', green) and a prescription for Dadaji; loading twice does nothing; removal deletes only `sample-` rows and unlinks a real child; on the free plan with fewer than 5 places it refuses with the spec's message.
- [ ] Implement; commit.

### Task 7: Demo script

**Files:** Create `docs/demo-script.md`.
- [ ] Write it as the spec's item 18; check every screen name and button label it mentions against the app copy with grep; commit.
