# Sukoon redesign: the banyan

Date: 24 December 2026. The owner asked for a whole new look, fluid motion, a much better family tree,
new icons and a review of every part, and picked "The banyan" from three drawn directions.

## Intent

A family is one living banyan. People are its leaves, elders sit at the foot of the trunk because they
are its roots, children are the new leaves at the crown. The logo's roof and lamp hang in the tree as a
lantern, and the result of a check-in is one of three lanterns being lit.

Must be true: clearly green in both themes, full of life, calm enough for a worried person, readable for
a 70-year-old on a mid-range Android phone. The last redesign was rejected for turning dark mode grey and
being too plain.

Anti-goals: grey or black dark mode; decoration behind reading text; motion on things done all day;
anything that delays Call 112; any dose, drug or disease advice; any cost.

Source drawings: `docs/design/banyan/app.js` and `src.html` (HTML/SVG; port the paths).

## Owner decisions

- Eldest at the bottom (roots). This replaces the earlier "eldest at the top".
- No limit on people. Only the name and the roof-and-lamp logo stay from the old look.
- Emergency rules changed separately (PR #24); this branch is stacked on it.

## Calls made without asking (the owner can reverse any)

- Family-history words stay factual: "Diabetes is noted for Savitri, Vinod and Rajesh." and "Tell your
  doctor about family history." The drawing's "watch for early signs" is not used.
- Descendants of someone with a condition get a dashed ring and the words "in the family", not "keep watch".
- Someone who has died: "In our memory" / "हमारी यादों में" / "Hamari yaadon mein".
- Typing a word to delete or restore stays, in the app's language: DELETE / हटाएँ / HATAO, RESTORE / वापस / WAPAS.
  The English word is always accepted too.
- The "Medical records" placeholder card goes: it promised something that does not exist.
- The red result shows no foliage. Call 112 is the first thing on it.
- PDF stays in English for doctors.

## Look

Fonts: Laila 600/700 for headings, names on the person page and the current question (20 px and up only);
Mukta 400/600/700 for everything else. Both cover Latin and Devanagari, so a separate Devanagari family is
no longer needed; keep the extra line height for Devanagari. Sizes: h1 30/38, h2 23/31, body 17/26,
bodyStrong 17/26, caption 15/21. Nothing a person must read is under 15, except tab labels at 14.

Palette (dark | light):

| Token | Dark | Light |
|---|---|---|
| bg | #0C3828 | #DDF0CC |
| surface | #17543D | #F4FCEB |
| raised | #1F6549 | #C6E4B1 |
| plate (name plates) | #1E6448 | #F4FCEB |
| hero | #17543D | #0F5C40 |
| onHero | #F2FAEA | #FFFFFF |
| line | #2B6B50 | #B5D79C |
| outline (controls, 3:1) | #74B493 | #5C934E |
| text | #F2FAEA | #10382A |
| textMuted | #BFDEC0 | #2C5440 |
| accent | #CDEB8B | #0F5C40 |
| primary | #CDEB8B | #0F5C40 |
| onPrimary | #0C3828 | #FFFFFF |
| glow (logo lamp) | #FFC98C | #F59A45 |
| foliage 1/2/3 | #0F422F #145139 #1C6446 | #CBE7B4 #B2DA98 #8CC374 |
| bark / barkShade | #A98760 / #8A6C49 | #93704A / #7A5B3A |
| leafChild / leafAdult / leafElder | #D6F09A / #9FD98C / #5FB583 (both themes) | |
| kin / onKin / kinBand | #E2BAFB / #2A1238 / #472F5E | #76338F / #FFFFFF / #EBD9F3 |
| lantern (lamp housing) | #08281C | #08281C |
| green / yellow / red lamps | #46DB8B / #FFD541 / #FF7466 | same, always inside a lantern |
| danger (buttons) / onDanger | #FF7466 / #2A0A06 | #A32D2D / #FFFFFF |

Lamp colours are only drawn on the dark lantern, with a sign (home, eye, hospital) and words. Text never uses
a lamp colour. Tests must check: text pairs 4.5:1, controls and lamps 3:1.

Shape: the "leaf corner". Buttons, cards, inputs, bubbles: large top-left and bottom-right, small other two
(`leafCorner(size)` in tokens: button 24/8, card 32/10, chip 18/6). Big surfaces only; small icons stay plain.
Space scale and 48 dp targets stay. One card level per screen: use space and dividers before boxes.

Easy reading stays (x1.3, 56 dp). `largeText` in the theme is true with Easy reading on or font scale >= 1.3;
layouts then go to one column, stack icon above words, and drop decoration.

## Motion

Motion shows what changed. Tokens: `press` 140 ms ease-out to 0.97; `fast` 150; `base` 220; `slow` 400;
`arrive` spring {duration 400, dampingRatio 1}; `settle` spring {duration 400, dampingRatio 0.8} only after a
finger let go; `sheet` {duration 300, dampingRatio 0.85}; `stagger` 45; EASE_OUT bezier(0.23,1,0.32,1), EASE_IN_OUT bezier(0.77,0,0.175,1).
Only transform and opacity, plus stroke offset on small SVGs. No setState per frame. Reduce motion: a short
fade or nothing, and stack screens use `animation: 'none'`.

- Tab bar: the leaf slides along the branch the moment a tab is touched (340 ms, leaning into the move);
  icons and labels never vanish in between. Screens do not slide between tabs.
- Tree: grows from the roots up on the first visit after the family changes, under 1.6 s, never blocking
  touches. Tracing a condition runs a line up the wood in about 700 ms.
- Result: the lantern drops, catches and glows. Words are readable from the first frame. It plays once per
  result, not when opened again from History. On red nothing waits.
- Chat: the chosen answer flies nowhere; it stays lit while the others fade, then the bubble settles in.
  Typing dots turn into the reply bubble. A leaf opens on the twig for each answer.
- Sheets follow the finger and can be flicked away. Toasts can too.
- Haptics (expo-haptics): selection tick on tab, chip and answer; light impact when a sheet or tree snaps;
  success and error for saving; a warning for red. Never alone, never on scroll.

## Shared contracts

Names are fixed so people can build at the same time.

- `src/theme/tokens.ts`: palette above, `leafCorner(kind)`, motion tokens. `useTheme()` also gives `largeText`.
- `src/ui/icons/index.tsx`: `type SukoonIcon = ComponentType<{ size?: number; color?: string; accent?: string; filled?: boolean }>`
  and: HomeIcon FamilyIcon ChatIcon HistoryIcon SettingsIcon AiIcon PracticeIcon AddPersonIcon MicIcon MicOnIcon
  SpeakerOnIcon SpeakerOffIcon PrescriptionIcon PrescriptionAddIcon PrescriptionReadIcon DoctorPageIcon MedicineIcon
  BloodIcon AllergyIcon CameraIcon GalleryIcon KinIcon EyeIcon CallIcon HospitalIcon DoctorIcon TemperatureIcon
  WaterIcon WeightIcon HeightIcon LockIcon EditIcon SunIcon MoonIcon WeatherIcon SendIcon BackIcon ForwardIcon
  CheckIcon PlusIcon CloseIcon TrashIcon BackupIcon RestoreIcon LogoutIcon WarningIcon RetryIcon FlagIcon
  LanguageIcon TextSizeIcon SearchIcon FitIcon ZoomInIcon ZoomOutIcon FindMeIcon PartnerIcon ParentIcon ChildIcon
  SiblingIcon ListIcon TreeIcon ClockIcon BagIcon InfoIcon VaccineIcon ShareIcon. 32 grid, stroke 2.4, round ends. Hidden from
  screen readers. `Button`'s `icon` accepts any `SukoonIcon`. After the screens are done no file imports lucide.
- `src/ui/art/`: `LeafAvatar({ face, size, age?, ring?: 'none'|'has'|'family'|'you', quiet?, label? })` (hidden from
  screen readers unless `label`), `Foliage({ variant: 'crown'|'corner'|'quiet', width, height })`, `Branch({ width, seed? })`,
  `Lantern({ light: Light, lit, size, play? })`, `LanternRow({ light: Light|null, lang, compact?, play? })`,
  `LogoLantern({ size, play? })`, `Twig({ done, total })`, `SeverityLeaf({ level: 0|1|2 })`, `LightBadge({ light, size })`.
  Faces: index 0 to 11 keep their meaning; 12 to 23 are new. `defaultFace(age, gender)` in `src/ui/faces.ts`.
- `src/i18n/`: `LanguageProvider`, `LanguageSync`, `useLang(): Lang`, `useSetLang()`, `say(lang, en, hi, hing)`
  (the existing `pick`), `relationLabel`, `genderLabel`, `conditionLabel`. Copy lives beside its screen in `*Copy.ts`
  as functions of `lang`. Tests render in English by default. Before any choice: the phone's language if it is Hindi,
  else English. The first screen asks for the language.
- Data (schema 6): `Member` gains `partnerIds: string[]`, `parentKinds: Record<string, 'birth'|'step'>`, `passedAway: boolean`,
  `bornOn: string | null` (YYYY-MM-DD or YYYY-MM or YYYY), `ageNotedOn: string | null`; `age` is worked out when read. Setting `selfId`.
  Old backups restore. Blood relatives and family history use birth links only.
- `src/family/banyan/`: pure `banyanLayout(people, size)` and `trace(people, condition)`, see the tree notes below.
- `src/ui/haptics.ts`: `tick() snap() success() failure() warning()`; never throw.

## The tree

Couples are units; children hang from the knot between their parents; several connected families are several
trunks; people without links wait on a branch at the side called "Not linked yet". Rows are generations with the
eldest at the bottom. No overlap, partners side by side (except a third marriage), no two families sharing a line,
same input same output, 120 people in well under 100 ms.

Screen: pan, pinch (point between the fingers stays still), double tap, momentum, rubber band, and buttons for
bigger, smaller, whole tree and find me. Opens readable, centred on "you". Tap a person: the tree moves to them, their
relatives stay bright, and a sheet offers Open page, Add relative (parent, partner, brother or sister, child), Edit.
Condition chips trace a condition. A Tree / List switch gives the same facts as headings and sentences; the list
is the default with a screen reader or large text. Detail drops as it gets smaller; only what is near the screen is drawn.

## Checks

Type checks and the full test suite; every audit finding assigned to a slice is fixed with a test or answered in
writing; a release build on the emulator in both themes, three languages, Easy reading and reduce motion.
