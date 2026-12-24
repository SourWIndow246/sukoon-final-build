# What the shared parts give a screen builder

State of `reimagine` on 24 December 2026, with every screen built and joined. The spec is
`docs/superpowers/specs/2026-12-24-sukoon-banyan-redesign-design.md`; when the two disagree, the spec wins.
Nothing here has run on a phone yet.

`lang` is always `'English' | 'Hindi' | 'Hinglish'`. `Light` is `'green' | 'yellow' | 'red'`. A `?` is optional.

## Rules that are easy to break

**Emergency**
- Never disable Send or the text box because of `busy` or `error`. Only an empty box or a result does that.
- On red, nothing waits for an animation, there is no foliage, and Call 112 is the first thing.
- A failed dial stays on the screen as text under the button. A toast is not enough.
- Haptics and colour are never the only sign.

**Language**
- All words come from `say(lang, english, hindi, hinglish)` in a `*Copy.ts` beside the screen. Inside a chat or a
  result use that chat's `lang`; everywhere else `useLang()`.
- Settings must not write the `language` setting itself. `useSetLang()` does it.
- Stored words (relation, gender, conditions, allergies) stay English in the database. Only labels are translated.
- Do not translate the date in `prescriptionLine`: `src/ai/nameFilter.ts` finds the doctor's name by that sentence.
- One thing has one name. `tests/i18n/sameWords.test.ts` fails when the same English is said two ways in Hindi or Hinglish, or the
  same Hindi sentence two ways in English. Before writing a new line, look for the one that is there.
- "बातचीत" / "baatcheet" is both a care chat and a saved check-in, never "जाँच". Save is "सेव करें", Cancel is "रहने दें".

**Look**
- Use `largeText` and `fontScale` from `useTheme()`, never the raw font scale with 1.3 (a phone sends 1.29999995).
  In a test use `Math.fround(1.3)`. When `largeText`: one column, icon above words, no decoration.
- `outline` is under 3:1 on `raised`: no outlined controls there. Dark `danger` on `surface` is 3.35:1: never as text.
- Text never uses a lamp colour. Lamp colours live inside a lantern or `LightBadge`.
- Tab screens need bottom padding: the bar overlaps the last 16 dp.
- Glows reach past their box: no `overflow: 'hidden'` on the parent.
- Do not put `onLongPress` on something whose main action is `onPress` unless holding does something else.

**Motion and touch**
- `useReduceMotion()`, not Reanimated's `useReducedMotion`. The root stack already drops its transitions with it.
- `toast.show(text, 'success' | 'error')` buzzes by itself; so do tabs, chips, tags and sheets. Add no second haptic.
- Only `src/ui/haptics.ts` may import expo-haptics. The VIBRATE permission is blocked in `app.json`, and a test checks both.

**Tests**
- English is the default with no provider. For another language: `renderScreens({ ...routes, _layout: layoutIn('Hindi') }, url)`
  from `tests/screens/harness.tsx`. It also saves the language in the test database.
- The router test library runs on a pretend clock. New answer buttons ignore a tap for `ANSWER_GUARD_MS`, so advance the timers
  first (`lateEnough` in `tests/screens/careChat.test.tsx`).
- `waitFor(async () => …)` breaks the tests after it ("overlapping act"). Wait for something on the screen, then check the database.
- Faces and lamps are hidden from screen readers: find them with `{ includeHiddenElements: true }`. IDs: `leaf-avatar`,
  `lamp-<light>`, `lamp-<light>-on` (only when lit), `lantern-lines`.
- `listCheckins` leaves out chats with nothing said. Seed a user message, or read with `unfinishedFor`.

## Theme: `src/theme`

- `useTheme()` → `{ c, t, icon, mode, preference, chosen, setMode, restoreMode, easyReading, setEasyReading, restoreEasyReading, largeText, fontScale }`
- `c`: `bg surface raised plate hero onHero line outline text textMuted accent primary onPrimary glow foliage1..3 bark barkShade
  leafChild leafAdult leafElder kin onKin kinBand lantern green yellow red danger onDanger`
- `t`: `h1 h2 body bodyStrong caption tab`, `family { regular semibold bold heading headingBold }`. `icon`: `small 20, medium 24, tab 28, large 32`.
- `leafCorner('button' | 'input' | 'card' | 'chip' | 'sheet')`, `bubbleCorner(mine)`
- `tokens.motion`: `press 140, fast 150, base 220, slow 400, tab 340, stagger 45, loop 1200, pressScale, pressScaleSmall`, springs `arrive settle sheet`
- `tokens.space`, `touch` (48), `radius`, `border { hair strong }`, `opacity { disabled hidden scrim tint }`
- `chosen` goes up when a person picks a look or a text size, not when a saved one is read back. `ThemeVeil` fades the change; it is mounted already.
- `useSaveAppearance()` → `(mode) => Promise<boolean>`: saves, changes and says when it could not.

## Kit: `src/ui`

| Export | Props |
|---|---|
| `Text` | native Text props, `variant? 'display' 'title' 'body' 'label' 'caption' 'tab'`, `muted?` |
| `Button` | `label onPress variant? ('primary' 'secondary' 'danger' 'ghost' 'hero') size? ('normal' 'large') icon? loading? disabled? hint? style? testID?` |
| `PressableScale` | Pressable props, `small?`. For every other thing that is pressed. |
| `Card` | View props, `tone? 'surface' 'raised' 'hero'` |
| `Chip` | `label selected? onPress? icon? tone? ('primary' 'kin') disabled? testID?`. Ticks by itself; without `onPress` it is a label. |
| `Bubble` | `role text instant? unfold? style? testID?`. `instant` for restored messages, `unfold` for a reply that replaces `TypingDots`. |
| `TypingDots` | `label testID?` |
| `Screen` | `children scroll? title? edges? backdrop? testID?`. `backdrop` is silent and dropped with large text. |
| `Sheet` | `visible onClose title? closeLabel? dismissable? testID? children`. Draws its own heading and Close: pass `title` and remove the heading inside. `dismissable={!busy}` while working. |
| `ToastProvider`, `useToast()` | `show(text, kind? 'info' 'success' 'error', { stays?, closeLabel? }?)`, `hide()` |
| `FaceTile` | `member index onPress onLongPress? hint?`. Two lines, words in the app's language, "In our memory". |
| `TagInput` | `value onChange suggestions label? placeholder? addLabel? removeLabel? onDraftChange? initialDraft? labelOf?`. Use `onDraftChange` to save a word typed but not added, `initialDraft` to put it back, and `labelOf` to show a label over the stored word. |
| `TabBar`, `tabLabels(lang)` | mounted already |
| `KeyboardAware`, `useKeyboardOpen()` | `children style? testID?` |
| `ListeningRing` | `size` |
| `Rise` | `index afterMs? style? testID? children` |
| `Wordmark` | `style? centered? markStyle? still? color?` |
| `useFocusLoad(load, deps)` | `{ data, error, loading, reload }`: reads again each time the screen comes back |
| `useOpenOnce()` | `once(() => router.push(…))`: the second tap of a double tap does nothing. For everything that opens or leaves a screen, never for Call 112. |
| `useReduceMotion()` | boolean |
| `haptics` | `tick() snap() success() failure() warning()`. `warning` only for a red result. |
| `motion` | `EASE_OUT EASE_IN_OUT DECIDED project(velocity) rubberBand(over, size) useSpringTo useTimingTo usePressScale(disabled, to?) useRiseIn(index, afterMs?) useShake useLoop useDrawIn` |
| `faces` | `FACES` (24), `faceLabel(face, lang?)`, `defaultFace(age, gender?)`, `ageGroupOf(age)`, `faceIndex(face)` |

## Icons: `src/ui/icons`

`SukoonIcon` = `{ size? = 24, color? = theme text, accent?, filled? }`, silent for screen readers, goes in any `icon` prop.
Without `color` it needs a theme. `filled` changes only Home, Family, Chat, History and Settings. Use sizes from `useTheme().icon`.

HomeIcon FamilyIcon ChatIcon HistoryIcon SettingsIcon AiIcon PracticeIcon AddPersonIcon MicIcon MicOnIcon SpeakerOnIcon
SpeakerOffIcon PrescriptionIcon PrescriptionAddIcon PrescriptionReadIcon DoctorPageIcon MedicineIcon BloodIcon AllergyIcon
CameraIcon GalleryIcon KinIcon EyeIcon CallIcon HospitalIcon DoctorIcon TemperatureIcon WaterIcon WeightIcon HeightIcon LockIcon
EditIcon SunIcon MoonIcon WeatherIcon SendIcon BackIcon ForwardIcon CheckIcon PlusIcon CloseIcon TrashIcon BackupIcon RestoreIcon
LogoutIcon WarningIcon RetryIcon FlagIcon LanguageIcon TextSizeIcon SearchIcon FitIcon ZoomInIcon ZoomOutIcon FindMeIcon
PartnerIcon ParentIcon ChildIcon SiblingIcon ListIcon TreeIcon ClockIcon BagIcon InfoIcon VaccineIcon ShareIcon

Privacy policy: `LockIcon`. These are the only icons: `lucide-react-native` is no longer installed.

## Art: `src/ui/art`

| Export | Props |
|---|---|
| `LeafAvatar` | `face size age? ring? ('none' 'has' 'family' 'you') quiet? label?`. `size` is the width; height is `leafHeight(size)`. Silent without `label`. |
| `LanternRow` | `light (or null) lang compact? play? label? announce? decorative?` |
| `Lantern` | `light lit size play? cord?` |
| `LogoLantern` | `size play? cord?` |
| `LightBadge` | `light (or null: not finished) size` (28 dp or more). Replaces the hand-made dots. |
| `SeverityLeaf` | `level 0 1 2, size?` |
| `Twig` | `done total`. Fills its parent's width, `TWIG_HEIGHT` 40. No words: keep "3 of 8" beside it. |
| `Branch` | `width seed? ends? ('across' 'left' 'right' 'free')`. `BRANCH_HEIGHT` 36; lanterns hang from `BRANCH_LINE` 20. |
| `Foliage` | `variant ('crown' 'corner' 'quiet') width height`. Never on a red result, never behind reading text. |
| `LIGHTS` | green, yellow, red |

- Result: `<LanternRow light={light} lang={lang} label={lightHeadline(light, lang)} announce play={fresh} />`, with the headline as
  visible text too. `play` only for a result that has just come, never from History. `announce` once per screen.
- `decorative` when the row sits inside something that already speaks for it.
- With large text the full row is one line per lantern and has no branch: line nothing up with `BRANCH_LINE`.

## Language: `src/i18n`

- `useLang()`, `useLangChosen()` (false until someone has chosen: for the first screen)
- `useSetLang()` → `(lang) => Promise<boolean>`: changes the whole app at once; false means the account could not save it
- `useRestoreLang()` → `(lang) => void`: after a backup, already wired
- `say(lang, en, hi, hing)` (also as `pick`), `LANGS`, `isLang(value)`, `LANGUAGE_NAMES`
- `relationLabel genderLabel kindLabel conditionLabel allergyLabel`, each `(stored, lang)`. What the family typed comes back as typed.
- Elsewhere: `lightLabel(light | null, lang)`, `lightHeadline(light, lang)` in `domain/lightWords`; `formatDate formatDay formatDateTime (…, lang?)`,
  `ageText(age, lang?, months?)` in `domain/dateText`; `timeAgo(from, now, lang)` in `domain/timeAgo`.
- Ready copy in three languages: `chat/chatCopy`, `ai/aiCopy`, `result/resultCopy`, `result/doctorCopy`, `voice/voiceCopy`, `theme/themeCopy`,
  `i18n/startupCopy`, and `languageTitle`, `languageHint` in `settings/settingsCopy`.

Mounted once in `app/_layout.tsx`: KeyboardProvider, LanguageProvider, ThemeProvider (starting in the look kept by KeepLook), KeepLook, ToastProvider, SessionProvider, then the database with
ThemeSync, LanguageSync and the clean-up. The error page brings its own.

## Data: `src/db`, `src/domain`

`useDb()`, `useAccountId()`.

**`Member`**: `id name age ageMonths? bornOn ageNotedOn passedAway gender kind face relation heightCm? weightKg? bloodGroup? conditions
allergies medicines vaccines familyFlags parentIds parentKinds partnerIds createdAt`. `parentIds` holds all parents; `parentKinds[id]` is `'birth'` or
`'step'`, and a missing one is birth. `age` is worked out when read.

**`db/members`**
- `listMembers(db, now?)`, `getMember(db, id, now?)`, `saveMember(db, member, now?)`, `removeMember(db, id)` → photo paths for `deletePhotos`
- `saveParentOf(db, childId, parent, kind)`: a new parent and the link to their child, both or neither. The person form uses it.
- `linkPartners(db, a, b)`, `unlinkPartners(db, a, b)`, `linkParent(db, childId, parentId, kind?)`, `removeParentLink(db, childId, parentId)`
- The link functions throw plain English meant for developers. Catch them and show your own words.
- `saveMember` makes the partner list exactly `partnerIds`, and does not refuse someone who is both parent and partner: use the two pickers below.

**`db/checkins`**
- `listCheckins(db, { memberId?, light?, limit? })`: pass `limit` for a short list
- `pageCheckins(db, { limit, after?, memberId?, light? })` → `{ checkins, next }`, for History in a FlatList
- `getCheckin messagesFor deleteCheckin unfinishedFor lastFinishedFor setDoctorFeedback(db, id, { verdict, note })`

**`db/prescriptions`**: `addPrescription getPrescription listPrescriptions latestPrescription`. To change or delete use
`editPrescription(db, id, input)` and `removePrescription(db, id)` from `src/prescriptions/photos.ts`; they look after the photo. The form's
clean-up on leaving must not delete a photo that a saved prescription owns.

**`db/settings`**: `getSetting(db, key)`, `setSetting(db, key, value)`. Keys: `selfId treeSeen appearance language easyReading weather aiChat aiRestDay readAloud
rxReading rxDraft voiceNoticeShown reportFiles plus`.

**`domain/family`**
- `livingMembers(members)`: for anything about being unwell. Already used by the Care chat tab and the new-prescription picker.
- `selfMember(selfId, members)`, `siblingLinks(member)` (parents for a new brother or sister), `birthParentIds(member)`
- `bloodRelativeHistory(id, members)` → `{ condition, relative, relation, kin }[]`, birth links only
- `familyCondition(raw)`: "sugar", "हाई बीपी" → the family-history word, or null. Show it with `conditionLabel`.

**`domain/memberForm`**
- `validateBasics(form, { lang?, now? })` → errors by `name age ageMonths bornOn`; `toMember(form, existing?)`
- `kindFor(form, existing, touched, now?)`: pass the whole form and give its answer to `toMember` as `kind`. Wired in `MemberEditor`.
- `parentChoices(memberId, members, partnerIds?)`, `partnerChoices(memberId, members, parentIds?)`: pass what is picked in the form
- `toMember` keeps partners, parent kinds, birth date and passedAway when the form leaves them `undefined`; clear with `null` or `[]`
- `QUICK_RELATIONS CONDITION_SUGGESTIONS ALLERGY_SUGGESTIONS BLOOD_GROUPS GENDERS KINDS`

**Report**: `exportMemberReport(db, memberId, now?, lang?)` → boolean, `exportFailed(lang)`, `shareTitle(lang)`.

## Care chat: `useCareChat(memberId, makeEngine, checkinId?)`

| Field | Meaning |
|---|---|
| `status` | `loading missing failed resume chatting readonly` |
| `member` | there as soon as it is read, also while `loading` |
| `lang` | the chat's language, for every word on that screen |
| `messages` | `{ key, role, text }[]` |
| `kind` | `'ai'`, `'practice'` or null |
| `options`, `answered`, `expected` | the buttons, and the progress |
| `result`, `checkinId` | `checkinId` changes after `undoLast`: read it each time |
| `busy`, `error` | `error`: `save reply limit undo` or null |
| `resumable` | `{ complaint, startedAt }` while `resume` |
| `unsaved` | a red is on the screen but not saved |
| `send(text)`, `pick(option)`, `canPick()` | true once the words are saved and shown. Use `pick` for buttons: it ignores a double tap. Ask `canPick` at the tap, before anything lights up or buzzes. |
| `canUndo`, `undoLast()` | practice only |
| `retry() continueLast() startFresh() startNew() carryOnPractice()` | |

What the screen does with it:
1. While `loading`: draw the header from `member`, Back and the typing dots.
2. `unsaved`: show `notSavedYet(lang)` with a button calling `retry()`. `startNew()` may stay on the red if it still cannot be saved. That is intended.
3. `canUndo`: a button `changeLastAnswer(lang)` calling `undoLast()`.
4. `readonly`: the messages, `readOnlyNote(lang)` and a button calling `startNew()`, with no composer. About someone who has died it is
   `readOnlyInMemory(lang, name)` and no button: `openCheckin` never begins or carries on a chat about them.
5. Pass `?checkin=<id>` from History and the result through `app/chat/[memberId].tsx` as the third argument.
6. `result.light === 'red'`: a fixed Call 112 footer.

`Composer` is `lang onSend onNotice? onVoiceStart?`. It has no `busy` any more.

## Tree: `src/family/banyan`

- `banyanLayout(people, { cellWidth, cellHeight, coupleGap, gapX, gapY, faceAt? }, { rootId? }?)` →
  `{ width, height, cell, nodes, couples, limbs, trunks, unlinked, shelf, generations, bounds }`
  - `nodes`: `{ id, x, y, generation }`, x and y the TOP LEFT of the cell; generation 0 is the eldest, at the bottom; -1 is unlinked
  - `couples`: `{ key, ids, knot, arms }`; `limbs`: `{ key, parentIds, childId, kind, family, path, startWidth, endWidth, box }`
  - `trunks`: `{ key, ids, x, topY, bottomY, width, topWidth, grounded }`; `shelf`: `{ box, branches }` or null, for "Not linked yet"
  - `bounds`: the linked family without the shelf, for "whole tree"
- `trace(people, conditionOf, condition, notedOf?)` → `{ has, family, noted, steps, limbs }`. Both functions return words already put through
  `familyCondition`. Steps with the same `order` light together; `step.has` is a full line, else dots.
- `relativesOf(people, id)` → `{ blood, partners, step, inLaws, closeness }`; `describe(people, id)` → `{ parents, partners, siblings, children }`
- `levelOfDetail(scale)` → `'face'` below 0.45, `'name'` below 0.7, else `'full'`
- `visibleNodes(layout, view, margin?)`, `limbsInView(layout, view, margin?)`: `view` in tree units, before zoom
- `limbD(limb or arm)`, `trunkD(trunk)`: outlines to fill. `curveD(path)`: a line to stroke. `sapPath(layout, step)` → `{ lines, arms, limb }` or null.

Drawing it:
1. For each `family`: all its limbs stroked about 7 wide in the background colour, then the same limbs filled. Then trunks, arms, knots, sap, people.
2. The name plate reaches the bottom of the cell and the leaf covers `faceAt` (default 0.36), because wood tucks in behind both. One cell size for all rows.
3. Tested sizes: 104x132 with gaps 14/20/40 (couple/x/y), 74x98 with 4/20/28, 170x210 with 20/24/48.
4. Row spacing varies: use `generations[].y`, never a formula.
5. 120 people are about 6,900 wide, and one limb can be thousands. Draw only what is near; never one bitmap of the whole tree.
6. Keep the layout in `useMemo` and people memoised. Pass `rootId` (the self id) and `bornOrder` when known.
7. In a test import `describe` as `describePerson`.

Limits: birth order gives way to fewer crossings. Rarely, in very big families, two limbs lie together for a short way.

## Where one screen hands over to the next

`tests/screens/joins.test.tsx` goes from the tree into the form and back, from a person's page into the tree, and from every list of
check-ins into its chat or result, with the real screens and nothing standing in. The other links are tested on their own screens.

| From | To |
|---|---|
| The tree's sheet, "Add a relative" | `/member/edit?relativeOf=<id>&link=parent\|partner\|sibling\|child`: the form opens with the links made |
| The tree's sheet | `/member/<id>`, `/member/edit?id=<id>` |
| A person's page | `/family-tree?focus=<id>&trace=<condition>`, `/member/edit?id=<id>&step=health`, `/(tabs)/history?memberId=<id>&at=<now>` |
| A check-in on Home, in History or on a person's page | finished: `/result/<id>?from=history`; not finished: `/chat/<memberId>?checkin=<id>` |
| The chat's finished card | `/result/<id>`, so the lantern may play |
| A result page with no result | `/chat/<memberId>?checkin=<id>` |

## Audit findings still open

The other findings in the eight audit reports are done, by the reports of whoever built each part; they were not all checked again
one by one at the join. Done means built and tested in Jest: nothing in this redesign has run on a phone or emulator yet.

| Finding | What is left | Why |
|---|---|---|
| motion-14 (keyboard over the composer) | Look at it on a phone | The keyboard does not exist in the tests |
| motion-23 (prescription thumbnails) | A small stored picture for each row | It needs a database migration. Rows load no photo at all now, and say "With a photo" |
| motion-26, the family list | A removed row goes without a fade | A toast says who was removed; History closes the gap smoothly |
| layout-13 (long History) | Day headings that stay at the top, and a search box | Built by day along the vine, in pages of 30 |
| tree-13, no parent recorded | Brothers and sisters are joined only through a parent | The data has no link between siblings. The sheet says to add a parent first |
| tree-22, "keep opening on People" | Nothing | The spec makes the tree the default. The list is the default with large text or a screen reader |
| icons-13, access-24 (icons with no word) | The theme button and the chat's speaker have no word beside them | The checker and the owner asked for small icons. Both have a spoken name, and the speaker says what it did |
| privacy-3 (preview signing key) | A package name and a private key for previews | The owner's action, and not before the exhibition of 4 to 13 January |
| privacy-4 (AI allowance) | A limit on refunded replies | Server side, not part of this redesign |
| privacy-5 (recent-apps picture) | Build it and look | `modules/sukoon-private-recents` has never been compiled |
| privacy-9 (app lock) | Decide | For the owner |
| words-33 (natural Hindi and Hinglish) | A native reader, for every line and first of all the disclaimer | Only a person can say |

For the owner as well: bubble corners (built as drawn, the spec says leaf), the new AI consent text and the same change to the public
privacy page, depression and anxiety as family history, and sharing the PDF straight from the result (it reverses an earlier ruling).

Also open:
- `loadResult` works out an old result's language from what was said and the app's language now. Saving it on the check-in would be exact.
- The launcher icon pictures keep their old green (#0B5D4B); the adaptive background and splash use the new ones.
- A red that cannot be saved is tried again when the person leaves the chat. If that fails too, it is lost.
- A backup an older Sukoon locked with a Hindi password holding a one-character ड़ or ढ़ does not open from a keyboard that types two.
- One word longer than about 92 dp can still break under a leaf on Home at 320 dp.
- `.maestro/demo-path.yaml` was brought in line by reading the screens and has not been run.
- Only tests use `linkPartners`, `unlinkPartners`, `linkParent`, `removeParentLink`, `restartCheckin`, `ancestorFlags` and `familyLayers` now.
