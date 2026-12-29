# Repository instructions

**Where rules live.** A rule that more than one agent must follow (Claude
or Codex, coordinator or card agent) goes in this file, `AGENTS.md`, never
only in `CLAUDE.md`: Codex does not read CLAUDE.md. `CLAUDE.md` is one line,
`@AGENTS.md`, plus notes that are only for Claude Code. Long procedures the
coordinator uses stay in skills (task-board, task-review, wave-push,
task-ladder, settle-design, design-discussions, delegate); this file holds
the rules every agent keeps and the lines that say when to use each skill.
The architecture, content rules, **Code quality** section and validation
gates below apply to all coding agents and human contributors.

## Workflow (the coordinator follows these without being asked)

- New request, including one that comes up while a task runs: a new card and
  GitHub issue at once. A running card never grows. (skill: task-board)
- Before starting a batch: propose it and wait for a yes. Pick each card's
  model by the ladder and the pools' limits. (skills: task-board, task-ladder)
- A card agent reports done: review it, simplify the diff, then merge. Never
  merge an unreviewed branch. (skill: task-review)
- A push is asked for, or a batch of cards is finished: run the push tier,
  push, close the issues with their commits. (skill: wave-push)
- A design question is open: list the questions with the count, then settle
  them one at a time with the count remaining. (skill: settle-design)
  The outcome goes to a GitHub Discussion. (skill: design-discussions)
- Any UI task: show the maintainer an HTML mockup of it before asking
  about or building it.
- Work handed to Codex: skill delegate.
- Before any merge, push or report to the maintainer: the background-task
  register holds no finished work.

Without a task-board card, a review requested directly by the maintainer may
use its requested branch and scope. Do not create issues, send messages,
merge, push or publish unless the maintainer has authorized that action.
Keep review reports in `docs/`, with evidence, reproduction steps, severity,
validation results and explicit limits. Preserve unrelated work.

## What this app is

A beginner-friendly tajweed course, **fully bilingual (Arabic + English)**, where every rule is taught with short text plus a colorful, clear illustrative animation beside it (e.g. an articulation diagram highlighting where a letter is produced, a noon sound "merging" into the next letter for idgham, a madd bar stretching for 2/4/6 counts). Riwayah is **Hafs 'an 'Asim**.

## Commands

```bash
npm run dev            # Vite dev server
npm run build          # tsc -b (all tsconfig projects) + vite build + PWA service worker → dist/
npm run preview        # serve dist/ (use this to test offline/PWA behavior; the SW is not active in dev)
npm run lint           # oxlint
npm run typecheck      # tsc -b only
npm test               # vitest run: *.test.ts in node, *.test.tsx in jsdom (vmThreads); a .test.ts needing a DOM starts with `// @vitest-environment jsdom`
npx vitest run src/tajweed/parse.test.ts   # single file; add -t "<name>" for a single test
npm run test:ui         # Playwright UI suite (Chromium only) against a production build; PW_PORT=<port> when another worktree's suite is running
npx playwright test e2e/home.spec.ts   # single file; add -g "<name>" for a single test
npx playwright install chromium   # one-time browser install, before the first test:ui run
npm run fetch-quran    # re-download verse text for every lesson example and every fetched word's ayah → src/data/quran.json, plus the words clips and letter cards recite (text + al-Husary ayah audio and word timings) → src/data/quran-words.json, and the 114 surah names (Arabic + English) → src/data/surahs.json
npm run fetch-mutoon   # re-download the classical poem lines (Tuhfa, Jazariyyah) → src/data/mutoon.json
npm run build-quiz-pool   # download the whole Quran (one API call), pick each rule's quiz verses → src/data/quiz-pool.json (prints its size; ≤ 400 KB)
npm run apk            # web build + `cap sync android` + Gradle testDebugUnitTest and assembleDebug → apk/tajweed-debug.apk
                        # (first run downloads Gradle/dependencies and is slow)
npm run release -- <patch|minor|major|x.y.z>   # maintainer only, on a clean main equal to origin/main: bump package.json,
                        # npm run check, signed APK (assembleRelease) → apk/tajweed-<version>.apk, commit "Release v<version>",
                        # tag, push, GitHub release with the APK as tajweed.apk (needs android/keystore.properties; see Distribution)
npm run release -- minor --dry-run   # print every step and command without changing anything
gh workflow run ios.yml --ref main   # maintainer: iOS build on GitHub's macOS runner (no Xcode needed here); unsigned
                        # tajweed.ipa, zipped simulator app and launch screenshot as run artifacts, no release touched.
                        # A v* tag push runs it too and attaches tajweed.ipa to that release (see Distribution)
gh workflow run ios.yml --ref main -f release_tag=v0.2.0   # maintainer: add or rebuild an existing release's tajweed.ipa
                        # (fails unless package.json on that ref is 0.2.0 and the release exists)
```

## Stack

Vite + React + TypeScript, built as a static PWA (vite-plugin-pwa / Workbox). Motion (`motion/react`) for SVG animations. Fonts are self-hosted via @fontsource so the app works offline. Capacitor wraps the same `dist/` into an Android APK (`android/`, generated by `npx cap add android` and committed; `npm run apk` builds it) and an iOS app (`ios/`, generated by `npx cap add ios`, Swift Package Manager, no CocoaPods, and committed; only GitHub Actions builds it, .github/workflows/ios.yml); Flutter/React Native were rejected because coloring letters inside joined Arabic words is the core UI primitive and browsers shape that reliably.

Build-level constraints that exist for the Capacitor/static-host build: `base: './'` in vite.config.ts and hash routing (`#/lesson/<id>`, `#/lesson/<id>/quiz`, `#/review`, `#/progress`, `#/letters`, `#/letters/<id>`, `#/about`, src/useHashRoute.ts). Don't switch to history routing or absolute asset paths.

TypeScript is split into tsconfig projects: `app` (src, excluding tests), `test` (tests, adds node types), `scripts` (Node scripts that import lesson data), `node` (vite.config.ts).

## Architecture

Data flows one way: **lesson data → verse markup → parsed segments → colored spans**.

- **src/lessons/** — one file per lesson (`Lesson` type in types.ts), registered in index.ts. Lessons hold bilingual prose, an `animation` id, `focusRules` (only these rules get colored in the lesson's examples), and examples as `verseKey` references only (under the section that teaches them, `LessonSection.examples`, else in `Lesson.examples` at the end; use `allExamples` from index.ts when all are meant).
  A section may spell out disjointed-letter names in boxes (`spellings`, the
  necessary-madd letter colored; src/components/LetterSpellings.tsx), and an
  example may list named verdicts under its note (`points`). A lesson may belong to a unit (`unit`, titles and order in src/lessons/units.ts); the home list groups a unit's lessons under its heading (its header also shows its learned lessons as a thin progress line along the header's bottom edge, `--success-text`, as wide as the learned share: none with none learned, full when complete; the unit holding the next lesson is not framed, but its Next badge is gold, `--next-fill`; a Continue button above the list opens the next lesson; only the next lesson's card is framed gold, `--next`, and only that card's button is filled, `--next-fill`), and `order` may be fractional (makharij: 2 intro, 2.1–2.5 chapters).
- **src/data/quran.json** — generated by `scripts/fetch-quran.ts` from the Quran Foundation API (the King Fahd Complex mushaf text `text_qpc_hafs`, with the tags of `text_uthmani_tajweed` moved onto it; `toMushafMarkup` in scripts/lib/mushaf.ts is the only place that aligns the two, and it fails, naming the ayah and rule, when a rule span would be lost) for exactly the verse keys the lessons reference, plus the ayah of every fetched word (so words.test.ts can check each word's position). Committed, never hand-edited. After adding/changing an example, run `npm run fetch-quran`; lessons.test.ts fails if a key is missing or its verse doesn't contain one of the lesson's focus rules.
- **src/data/mutoon.json** — generated by `scripts/fetch-mutoon.ts` from Alukah.net, with every line of Tuhfat al-Atfal (61) and al-Muqaddimah al-Jazariyyah (109), grouped by section heading. Committed, never hand-edited. **src/mutoon/parse.ts** is the only place that page's HTML is interpreted (unit-tested against a fixture in src/test/fixtures/); a lesson's optional `mutoon` refs (`src/lessons/types.ts`) point at line ranges in it, rendered by `MatnPanel` (src/components/MatnPanel.tsx) after a lesson's examples.
- **Stepped lessons** (`Lesson.stepped`, so far only harakat): each section is a step, shown one more at a time under a progress line by a Next button fixed at the bottom, which becomes the quiz link at the last step. A section's `check` asks one of the lesson's choice questions there (StepCheck.tsx); it records nothing. A stepped lesson starts at its first step each time it opens.
- **Decision tree** (`LessonSection.tree`, so far only the ra lesson: src/lessons/ra-tree.ts). One tree of questions whose leaves are heavy, light or either way, rendered by DecisionTreeWidget (src/components/) as two tabs: a summary (per main case, a heavy and a light column, then the either-way cases) and a walk through the tree one choice at a time that records nothing. Labels mark ayah references as `[26:63]` and terms as a bracketed word of one of the tree's `terms`, whose sheet shows the letters and links to their lesson (src/lessons/tree.ts reads them). The ra lesson states its cases there, not in section prose.
- **Summary tree** (`LessonSection.summaryTree`, so far only the badal-silah lesson's last section: src/lessons/madd-tree.ts, every madd by what follows the madd letter, with its counts), rendered by SummaryTreeView (src/components/), all shown at once. A change to a madd lesson's names or counts changes it too.
- **Learned** is set only by passing the lesson's quiz (no manual button); the lesson page names it beside the title.
- **Quiz page** (`#/lesson/<id>/quiz`, src/components/QuizPage.tsx; LessonView ends with a "Test yourself" link to it when `hasQuiz`). src/quiz/draw.ts draws each attempt (up to `QUIZ_LENGTH`, 8, questions; fewer when the lesson has less material) with a seeded RNG (src/quiz/random.ts): tap-the-letters and "which rule is at the highlighted part?" questions from the lesson's examples and from the pool, plus the lesson's authored `quiz` questions. A new attempt passes over the questions earlier ones asked (`askedKey`: the verse and rule, or an authored prompt) until the lesson has no other, then takes the least recently asked first. The page records each drawn attempt with `recordAskedQuestions` (src/progress.ts, its own validated localStorage key, so it holds across visits; at most `MAX_ASKED_PER_SCOPE` per quiz; Reset progress clears it); `draw` is passed the history and stays deterministic. A lesson with fewer questions than an attempt holds asks them all each time. There is one level, hard: no difficulty control or stored difficulty. A "which rule?" question colors the whole rule span (a heavy or light one a single letter) and shows only the words around it, with the full ayah on request (`contextWindow` in src/lessons/quiz.ts); an attempt asks about an ayah twice only when the lesson's own material has no other. It asks only about the lesson's own focus rules, never an earlier lesson's (the full review does that), never fills up with them, and never asks the same question twice (same verse and rule, or same authored one); a "which rule?" question's wrong options may be any confusable rule taught up to the lesson (focus rules of lessons up to its `order`). A lesson uses the pool only when it can ask one of its own rules (`usesPool`). A lesson without focus rules (makharij) gets only its authored questions. A lesson that reads whole surahs (`quizOnItsSurahs`, the unit 9 practice lessons; its examples are every ayah of them) asks only about those ayat and its authored questions: no pool. A tap question accepts every letter that has the rule, so a generated one is not asked where the API leaves such a letter untagged (`taggedEvery`, src/tajweed/derived.ts; never for natural madd); a Hafs special word is only tapped, and no "which rule?" option is one the letter could have as well. For izhar (halqi and shafawi), waqf signs and heavy/light letters the marks are read from the verse by src/tajweed/derived.ts, which refuses a verse holding a letter it cannot decide (ra, a verse-initial hamzat al-wasl, a madd letter after a heavy one); not teacher-checked. An izhar answer is the noon or tanween letter only, never the throat letter after it. An izhar question on an ayah ending in a noon sakinah or tanween runs on into the next one (`askedMarkup`, derived.ts: its first words, until one does not end in either; none after a surah's last ayah), shown after the ayah number with a note to read on; fetch-quran and build-quiz-pool store those next ayahs. A "which rule?" answer names `madda_obligatory` by its kind — muttasil, munfasil or silah kubra (`MADD_KIND_IDS`, rules.ts; read from where the hamza falls by `maddKind` in derived.ts, a span it cannot decide is not asked; not teacher-checked) — while taps, colors, legends and stored history and stats keep the one rule and its combined name. The ra lesson's heavy/light questions are about ra only, from its hand-placed marks, and a tap needs every ra of the verse marked and none at the verse's end (stopping changes it). After Check, a tap question shows a verdict ("Correct!" or what was found and how many extra letters were picked) and up to three groups of words: found (green), missed (gold, `--tj-quiz-missed`), does not have the rule (red); each word once, only its group's letters colored (Quiz.tsx TapQuestion, TajweedText `answerWords`). Answers are always derived from the markup (src/lessons/quiz.ts); "which rule?" options come from the confusable-rules map in rules.ts, restricted to taught rules.
- **Full review** (`#/review`, src/components/ReviewPage.tsx; a card under the home page's Continue button, and Lessons in the header). `drawReview` (src/quiz/draw.ts) draws `REVIEW_LENGTH` (15) questions on all rules, or on those of the learned lessons (that choice is disabled, with the reason, while nothing is learned): up to `REVIEW_MAX_AUTHORED` (3) authored questions of the lessons in scope, then pool verses, always for a rule asked least so far, with no ayah twice and, as in a lesson quiz, no question asked before while there is a newer one (history under `REVIEW_ATTEMPTS_ID`; among the rules asked least, one with a new verse first; heavy and light only with a `WEIGHT_LESSONS` lesson in scope). After checking it links the lessons of the missed questions (`lessonTeaching`, src/lessons/index.ts). The attempt is recorded under `REVIEW_ATTEMPTS_ID` (src/progress.ts): it marks nothing learned and shows on the progress page only in the accuracy by rule. The choices it shares with the lesson quiz are in src/components/QuizControls.tsx, the pool loading hook (`useQuizPool`) in src/data/quizPool.ts.
- **src/data/quiz-pool.json** — generated by `scripts/build-quiz-pool.ts` (API code shared with fetch-quran in scripts/lib/quran-api.ts): per API rule, and per derived rule (izhar, tafkheem, tarqeeq), up to `PER_RULE` (18) hard verses (see `TIER_LIMITS` and `WEIGHT_TIER_LIMITS` in src/quiz/pool.ts) spread across the whole Quran; a rule no hard verse exercises takes the next tier that has some (`TIER_ORDER`). Committed, never hand-edited; pool.test.ts fails if it no longer matches the tiering or exceeds 400 KB. Loaded on demand (src/data/quizPool.ts) as its own chunk, which the service worker precaches.
- **src/tajweed/rules.ts** — rule ids are the API's class names verbatim (`qalaqah`, `ikhafa`, `madda_obligatory`, … — 17 in total, including the API's own spellings). Each maps to a color token; the colors themselves are `--tj-<token>` CSS variables in src/styles.css (light + dark). A test enforces every token is defined in both themes.
- **src/tajweed/parse.ts** — the only place API markup is interpreted (never `dangerouslySetInnerHTML`). Tags nest in ~33 verses; innermost rule wins. `<span class=end>` becomes the ayah number. Verified to round-trip all 6,236 verses.
- **The mushaf's writing** decides what code reading the text may assume (all of it from `text_qpc_hafs`): sukun is U+06E1 (`SUKUN`, src/tajweed/letters.ts) and U+0652 is the "not pronounced" circle; open tanween is U+0656, U+0657 and U+065E (`TANWEEN`, src/tajweed/derived.ts), and tanween before a silent alif sits on the letter before the alif; the small alif is a mark (U+0670) on the letter before it, so a hand-placed mark takes `smallLetter: true` to colour it alone; a vowel written on a tatweel belongs to the letter before (`splitGraphemes`, src/tajweed/graphemes.ts, so letter positions count it as one). There is no lam-alif stop sign.
- **src/components/TajweedText.tsx** renders segments (a span starting with a small letter gets a word joiner first, `colorableText`, or the browser paints it in its base letter's colour; the ayah number is bare digits the mushaf font draws as its ornament); **AyahExample** names the ayah (surah by name from src/data/surahs.json, via `surahName` in src/data/quran.ts; the clip audio credit does the same) and adds per-ayah audio (al-Husary, the EveryAyah file on mirrors.quranicaudio.com that its word timings (`getAyahTiming`, `ayahs` in src/data/quran-words.json) are in — the same file for the highlight and the sound, cached by the service worker on first play). A long example (`LONG_AYAH_WORDS`, 8 or more words) is shown as an excerpt (`exampleExcerpt`, src/lessons/quiz.ts; one word either side of its colored words when they are at most `CLOSE_WORDS` apart, or the example's own `excerpt` word range; an example with `wholeAyah` (a reason) is shown whole, and excerpt.test.ts fails otherwise). Its "Show the full ayah" toggle shows the whole ayah; the excerpt's Listen plays only its shown words (`wordsAudioSpan`), the full ayah the whole of it, both al-Husary (WORD_RECITATION). `npm run fetch-quran` fetches the excerpts' words (`excerptWordKeys`, from the markup it just downloaded); word positions count only words, not a hizb or waqf sign standing alone (`verseWordTexts`). The word being recited gets a soft band (`.recited-word`, `--recited-band`; TajweedText's `recited` position, background only, so letters, rule colors and joining are unchanged): its clock is the driver's `onTime` (createHtmlAudioDriver) or `followAudioTime` for the full ayah, the band is the word whose span holds the position (`wordAt`), and it clears on pause, end, failure, toggle and unmount. An example's `meantWord` (the word its note is about, e.g. the silah exceptions in badal-silah.ts) keeps that band while nothing plays, so the word meant stands out in the shown words; the lesson's `excerpt` names the words shown. Lesson examples only, never quizzes. Every example ayah's timings are stored by `npm run fetch-quran` (`ayahTiming`, ~18 KB minified), so src/data/ayahs.test.ts checks each one has a span per word.
- **src/animations/** — one clip per animation, registered by id in index.ts. The id union lives in ids.ts so lesson data stays React-free (the Node fetch script imports lessons). A clip (player/clip.ts) is a list of steps, each a duration, a bilingual caption and `render(progress)` drawing an SVG frame (tweened by the step's 0–1 progress, or static); AnimationPlayer (player/) plays it with video-style controls and never autoplays. A lesson's `animation` plays beside its text, unless one of its sections already plays that same clip: then only that section's copy, under its text, renders (LessonView shows each clip once). A section's `animation` plays under that section.
- **Letters page** (`#/letters`, a card per letter at `#/letters/<id>`; src/letters/, src/components/LettersPage.tsx and LetterView.tsx, lazy-loaded). Each card shows the letter's makhraj (src/animations/mouth/makharij.ts), its qualities from the sifat data (`sifatOfLetter` in mouth/sifat.ts) and a clip (LetterClip.tsx) ending with al-Husary saying that letter's word. Words are keys in `LETTER_WORDS` (src/animations/words.ts; with `CLIP_WORDS` they make `FETCHED_WORDS`, which fetch-quran downloads). Not a lesson: no unit, quiz or progress; `LETTERS_REVIEWED` gates its not-reviewed notice. Tongue letters also get a roof-of-the-mouth view (mouth/RoofDiagram.tsx, shapes in makharij.ts, how-to-read text in mouth/guide.ts; not teacher-checked).
- **src/i18n/** — `Bilingual = { ar, en }` is the type for every user-facing string; `useLocale().t()` picks one. LocaleProvider sets `<html lang dir>`. UI strings are in ui.ts; lesson strings stay in the lesson files.
- **Header and About.** The header (src/components/SiteHeader.tsx, in App.tsx) has two rows at every width: the logo (public/icon.svg by a relative path), the app name, the Update button (APK only, see Update check) and the language button; then the navigation (Lessons, Letters, Progress, About; `navSectionOf` in useHashRoute.ts maps lesson and quiz pages to Lessons and a letter card to Letters). The current item is bold, underlined, accent-colored and `aria-current="page"`. On an edge-to-edge Android WebView the top inset is `--top-inset` (styles.css; Capacitor's SystemBars sets the variable): the header pads by it, and an opaque strip in the header colour (`body::before`, fixed) covers it on every page so scrolled content never shows under the status bar. There is no footer: the report and contact links live only on the About page (AboutPage.tsx), one open card per section in this order: version and updates, what the app is, sources and credits, review status, contact and reporting.

## Content rules that span the codebase

- **Never type, generate, or "fix" Quran text by hand.** All ayah/word text comes verbatim from a vetted source (the KFGQPC mushaf text, as the Quran Foundation API's `text_qpc_hafs`) and is referenced by `surah:ayah[:word]` key. Keep source attribution/licensing info alongside imported data. This includes a word a lesson note, quiz text or caption talks about: write `{w5}` or `{last}` (the ayah's word position, waqf and hizb signs not counted; `{w3@1:7}` where the string has no ayah of its own), never the word itself nor "the fifth word". src/lessons/wordRefs.ts reads the word from the verse and `WordedText` shows it (quiz prompts and explanations, example notes and points, clip captions only); wordRefs.test.ts enforces this.
- **Never type, generate, or "fix" classical-poem (matn) text by hand either.** Lines from Tuhfat al-Atfal and al-Muqaddimah al-Jazariyyah come only from `npm run fetch-mutoon` (src/data/mutoon.json, source Alukah.net); a lesson's `mutoon` refs point at line numbers found in that fetched data, never guessed or retyped.
- A lesson's `mutoon` (if present) always shows **both** poems, Tuhfa then Jazariyya, each its own clearly separated section; a poem with no section on the rule is `'not-covered'`, rendered with a short empty-state note, never omitted.
- **One tajweed color system**, defined once as tokens and reused by text highlighting, animations, and legends. Follow the widely used color-coded-mushaf convention (madd = reds by length, ghunnah/ikhfa/idgham-with-ghunnah = green, qalqalah/tafkhim = blues, silent letters = gray, bronze in the dark theme where gray was hard to see; gold `small_letter` is no rule: it points at a small alif, waw or ya where the writing is taught) so learners can transfer to a printed tajweed mushaf. Map the API's rule classes onto these tokens rather than inventing parallel names.
- Colors must be distinguishable in dark mode and never the only signal: rule spans carry a `title`, and lessons show a RuleLegend naming each color.
- When highlighting part of an Arabic word, change **only color** on the span. Changing font, size, weight, or inserting elements with padding/margins breaks letter joining.
- Keep the Quran-script font (`--font-quran`, KFGQPC Uthmanic Hafs) separate from the UI fonts (`--font-ui-ar` Noto Naskh Arabic, `--font-ui-en` Noto Sans). Its file (src/assets/fonts/, license beside it) is shipped unchanged: never subset, convert or edit it. Elements inside `.quran` must inherit its font (`:lang(ar)` would give every span the UI font).
- Each lesson holds Arabic and English text side by side in the same file so the two languages cannot drift apart; tests fail if either language is empty. In English strings, avoid ending a sentence with an Arabic run (bidi moves the punctuation).
- Rule explanations must be reviewed by a qualified teacher before release: `reviewed: false` on a lesson shows a notice until then.
- Animations must respect `prefers-reduced-motion`: AnimationPlayer then renders every step at progress 1 (its end state, untweened), so a step's end frame must read on its own.

## Learning path (lesson order)

Units in the conventional beginner order (Tuhfat al-Atfal's sequence), each lesson in one; unit N's lessons are N, N.1, N.2 … (src/lessons/units.ts). Every unit has a `level`: `core` units (1-9) come first on the home page, `advanced` ones (10-12) sit under an "Advanced" heading after them; the summary counts them separately and "next" never points into Advanced while a core lesson is unlearned (`nextLesson`). Each step only depends on earlier ones; examples come from short, familiar surahs (Juz 'Amma, Al-Fatiha).

1. Getting started: the letters; harakat and sukun; shaddah and tanween; istiʿadha and basmala
2. Makharij: intro, then the five areas (each makhraj's exact contact point drawn in its clip)
3. Noon sakinah & tanween: izhar, idgham, iqlab, ikhfa
4. Ghunnah & meem sakinah: ghunnah on mushaddad noon/meem, then meem sakinah
5. Lam & merging letters: lam rules (shamsiyyah/qamariyyah, lam of Allah), idgham of letters
6. Madd: natural, muttasil/munfasil, lazim, madd when stopping (ʿarid, leen, ʿiwad), badal and silah
7. Heavy & light letters: heavy/light, ra, qalqalah
8. Stopping & starting: waqf, hamzat al-wasl
9. Practice & review: whole short surahs (al-Fatiha, Juz ʿAmma) with every rule colored, mixed quiz
10. Going deeper: sifat al-huruf (advanced)
11. Hafs special words (advanced): saktat; imalah, tas-hil, ishmam/rawm; sad/seen words; places read two ways
12. Finer levels (advanced): levels of tafkhim, levels of ghunnah, complete/incomplete idgham

Each lesson: short explanation → animation → highlighted Quran examples with audio → a link to its quiz page.

## Distribution

Audience is family and friends, not app stores. Store publishing is out of scope.

- Primary: the PWA deployed to GitHub Pages (https://muhammadmoustafa.github.io/tajweed/) via `.github/workflows/deploy.yml` on every push to main, shared as a link and installed via "Add to Home Screen" (works on iPhone too, auto-updates).
- Secondary: a sideloaded Android APK, published as a GitHub release by `npm run release`; https://github.com/MuhammadMoustafa/tajweed/releases/latest/download/tajweed.apk always gets the newest. A relative installs it by opening the file on their phone and allowing "install unknown apps" for that source when prompted, since it isn't from the Play Store. Anyone with the pre-0.2.0 preview app uninstalls it once first (it was signed with a different key); every release after installs in place. `npm run apk` still builds a debug APK (this PC's debug key, so it cannot update a release install) (`apk/tajweed-debug.apk`, gitignored) for testing. Keep the web app free of browser-only assumptions that would break inside the Capacitor WebView (e.g. rely on relative asset paths, cache audio for offline use).
- iPhone: the PWA (Safari, Share, Add to Home Screen) is the way in; there is no App Store or TestFlight build. .github/workflows/ios.yml (macOS runner, free for this public repo) builds `ios/` from the same web build: an unsigned device build packaged as `tajweed.ipa`, a simulator build, and a smoke test that boots the newest iPhone simulator, installs and launches the app and screenshots it. The .ipa, the zipped simulator app, the screenshot and the xcodebuild logs are run artifacts. On a `v*` tag push (`npm run release`) it waits up to 10 minutes for that tag's release and uploads `tajweed.ipa` to it beside `tajweed.apk` (the only release assets); a manual run (`gh workflow run ios.yml --ref main`, or Actions, "iOS build", Run workflow) touches no release. To add or rebuild an existing release's .ipa (e.g. v0.2.0, released before the iOS project existed), give the manual run `release_tag` (`gh workflow run ios.yml --ref main -f release_tag=v0.2.0`): it builds the commit it was dispatched on and uploads `tajweed.ipa` to that release with `--clobber`. Before the macOS build it fails unless package.json's version there equals the tag without its `v` and the release exists, so an .ipa of another version is never attached (the same version check guards tag pushes). The .ipa is unsigned: only a tester who sideloads it with their own Apple ID (e.g. Sideloadly or AltStore; 7 days on a free Apple ID) can install it. The workflow's shell steps are in the YAML; scripts/ios-ci.ts (version settings, simulator choice; logic in scripts/lib/ios.ts) and scripts/ios-xcodebuild.sh (logged xcodebuild) back them.
- Version: package.json's `version` is the only source. android/app/build.gradle reads it for versionName and versionCode (major*10000 + minor*100 + patch, so minor and patch stay below 100); the iOS build passes `iosBuildSettings` (src/update/version.ts) to xcodebuild: MARKETING_VERSION (CFBundleShortVersionString, the version without a prerelease suffix) and CURRENT_PROJECT_VERSION (CFBundleVersion, the versionCode); the app gets it through Vite's `__APP_VERSION__` (src/update/appVersion.ts) and shows it with UpdateStatus.
- Android Back (MainActivity.java): goes back through the WebView's history (the hash routes) and leaves the app only from the first page.
- Update check (src/update/, Android APK only, via `Capacitor.getPlatform() === 'android'` (`isAndroidApp`, so neither the web app nor the iOS app calls the API or offers the APK; the iOS version line still shows); the PWA updates through its service worker and never calls the API): at every app start, the GitHub latest-release API (failures silent); a newer version shows a banner with its install steps (UpdateInstall) and Later (Later hides that version and deletes its download). UpdateStatus adds a "Check for updates" button that checks on demand. A check that finds a newer release stores it in the API's own shape (`rememberRelease`; read back only through `releaseFromApi`'s checks, `releaseFromStored`), and a check that finds none forgets it. While the release is put off with Later, the header's first row shows an "Update" button (UpdateButton.tsx): one tap downloads when needed and opens the installer through the same transfer as the banner (`updateNow`, transfer.ts), and a step that needs the person (permission, failure, or a release with no checked digest) brings the banner back. `useUpdatePrompt` decides between banner and button from the stored release, the dismissal and the transfer phase. The app downloads, checks and installs the APK itself, through its own native plugin (transfer.ts → UpdatePlugin.java and UpdateDownload.java in android/): by itself on an unmetered network, on a metered one when the user presses Download. Trust boundary: JavaScript gives only a version and the size and SHA-256 the API published (`digest`); the plugin builds the address (this repo's `tajweed.apk` of that version), follows only https redirects, caps the size, writes one fixed file in files/updates (the only folder FileProvider shares), and offers it to Android's installer only when size, digest, package name and a higher versionCode all hold, checking the digest again at install. Failed, cancelled, declined and already-installed files are deleted. When "install unknown apps" is off, the app explains it and opens that setting. No digest in the API, or any failure, leaves the browser link: a plain link with no target, which Capacitor's WebView hands to Android (an ACTION_VIEW intent), so the system browser downloads the APK. The service worker must not cache api.github.com (vite.config.ts runtimeCaching).
- Release key, once per maintainer machine (never in the repo): create it outside the repo with
  `keytool -genkeypair -v -keystore "%USERPROFILE%\.android\tajweed-release.jks" -alias tajweed -keyalg RSA -keysize 4096 -validity 36500`
  (keytool ships with Android Studio: `"C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe"`), then copy android/keystore.properties.example to android/keystore.properties (gitignored) and fill in `storeFile` (forward slashes, e.g. `C:/Users/<you>/.android/tajweed-release.jks`), `storePassword`, `keyAlias=tajweed` and `keyPassword`. Back up the .jks and its passwords somewhere safe: an APK signed with another key cannot update an installed one, so losing it means everyone uninstalls and reinstalls. Without keystore.properties a release build fails with a message naming the file; debug builds do not need it.
- Releasing: on main, clean and pushed, `npm run release -- patch` (or `minor`, `major`, an explicit `x.y.z`; the first release is `npm run release -- 0.2.0`, the version package.json already holds, so it skips the bump commit). Try `--dry-run` first. It refuses unless on main with a clean tree equal to origin/main, the tag is new and the key file exists. Release notes are the commit subjects since the previous `v*` tag (without `Roadmap:` commits) plus the install note (Android: the APK; iPhone: the web app via Safari; the unsigned .ipa for sideloading testers, arriving a few minutes later). If the iOS workflow fails on a tag, the release stands with the APK alone: re-run the run's failed jobs for a passing hiccup (e.g. the release came after the 10-minute wait); a fix to the workflow lands on main and a manual run with `release_tag` then attaches that release's .ipa (a re-run uses the tagged commit's workflow, so it would not see the fix).

## Code quality

These rules adapt the maintainer's imported guidelines to this TypeScript,
React, static PWA and Capacitor repository. **Review** means a reviewer must
read for the property; the named tools do not prove it. Existing violations
belong in a report with evidence, rather than being silently grandfathered in.

| Rule | Enforced by |
| :--- | :--- |
| One operation, one owner. Extend the existing modules for Quran/API parsing, graphemes, quiz draws, progress storage, bilingual formatting, audio, versions and process execution; merge duplicate algorithms instead of adding local copies. | Review; architecture above |
| Use canonical domain names and types from their owner. Ordinary TypeScript type aliases and import syntax are allowed; do not invent a second vocabulary for the same tajweed rules, colors or data. | TypeScript; rule/color tests; review |
| Keep component state local and derived data pure. Shared mutable state must have one documented owner, stable snapshots, notifications and cleanup. The progress external store is intentional; test failed writes, resets and cross-tab events. | Progress and component tests; review |
| Validate external JSON and persisted records at runtime before treating them as typed data. Check IDs, finite numbers, ranges, dates, uniqueness and relationships (such as score versus answers), with context on rejection. A cast or generic fetch type is not validation. | Boundary tests; review |
| Generated content refreshes validate the entire set before replacing outputs. Stage related files, report the source/key/value causing a failure, and avoid partial or truncated output; test failure after an earlier successful download. Never hand-edit Quran or matn text. | Data-integrity tests; script failure tests; review |
| Distinguish broken required content from optional capability failures. Missing required bundled data is an actionable error. Storage unavailable, uncached audio offline, or an optional update check may degrade gracefully when the behavior is documented and tested; never fabricate text, quiz answers or timings. | Failure-path tests; review |
| Handle failures at a clear boundary. Catch rejected media/network/import promises; show a bilingual, accessible error/retry when user-requested work fails. Startup update checks may stay silent. Lazy-route failures must leave navigation and recovery usable. | Component/browser failure tests; review |
| Name behavioral limits, intervals, thresholds and defaults in the owning module, with a short reason. Do not extract ordinary layout coordinates or self-explanatory arithmetic merely to replace literals. | Review |
| Remove unreachable code, obsolete paths and unused dependencies. Keep strict TypeScript and lint warning-free; fix underlying problems rather than disabling checks broadly. | `npm run lint`; `npm run typecheck`; review (dead exports and dependencies) |
| Clean up subscriptions, timers, animation frames and media on unmount or replacement. Keep asynchronous results from overwriting newer state. | Player/component tests; review |
| Preserve bilingual strings, `lang`/`dir`, Arabic joining, the single color system, non-color cues and reduced motion. Quran/poem provenance and qualified-teacher review remain mandatory as specified above. | Content/component tests; browser checks; review |
| Preserve relative asset paths, hash routing, offline precaching and platform-specific behavior. APK update/download UI is Android-only; native iOS and browser/PWA paths require their own tests. | Build; update tests; browser checks; native build/smoke checks |
| Tests assert content, data and observable behavior. Use seeded RNGs, injected clocks/media/network/storage and bounded waits for completion; do not grade correctness by wall-clock speed. Geometry checks are allowed specifically to detect clipping, overlap or overflow; screenshot artifacts may aid inspection but are not the correctness oracle. | Vitest; Playwright; review |
| A bug reproduction asserts the intended behavior. If a review branch temporarily uses `it.fails`, label it with the reported issue and remove `.fails` with the fix; report expected failures separately from ordinary passing tests. Never suppress a defect without evidence. | Review; Vitest unexpected-pass failure |
| Run `npm run check` for every change; run the relevant production browser tests for UI, routing, media and PWA changes, plus native checks for native/build changes. Record commands, counts, warnings and blocked checks; do not call an unrun gate passed. | Commands below; CI where configured; review |
| Releases must identify the exact source revision and preserve platform artifact/version agreement. Keep signing secrets out of tracked files; report partial release state and recovery accurately. | Release/iOS tests; workflows; review |
| Security is designed in wherever input crosses a trust boundary: file paths from input (no path outside its folder, no links), starting a process (no shell built from input), parsing files or JSON a user may have been sent (no unbounded allocation or recursion from an input value), any network listener or release/signing step. A card that touches one is thought through as an attack, and its report says what was checked and what an attacker could still do. | Review |
| Docs move with the change: AGENTS.md, docs/roadmap.md, the README and any doc that describes the behaviour. | Review (at merge) |
| Agents stop only their own processes, by verified PID, never by process name; register and close their background work. External writes require maintainer authorization for that action. | Review; background-task registry |

The imported C++/XPPAUT-specific tools, Model/Session ownership rules, extension
lists, numerical golden files and upstream paper log do not apply here. No
`dupcheck`, sanitizer or other uninstalled checker is claimed as enforcement.
See [the initial review](docs/code-review-2026-10-01.md) for existing gaps.

## Task agents

Work is run as a task board (docs/roadmap.md). An agent
(.claude/agents/task-easy, task, task-hard: low, medium and high effort,
the model chosen per card by the task-ladder skill) implements one card in
the worktree its brief names (`.claude/worktrees/<ID>`, branch
`task/<ID>-<slug>`):

- Work only there, with every path in this file adapted to it; run
  `npm ci` there first. Commit on its branch and stop. Never merge, push,
  touch the main branch, or write to GitHub.
- Read "Code quality" first: every rule there holds for your change, and
  the rows enforced by "review" are what your diff is read for.
- Security: a card that touches a trust boundary ("Code quality"'s
  security row) is thought through as an attack: what a hostile request,
  file or name could make it do. Say in the report what you checked; a
  weakness found but not fixed is reported, never left silent.
- No duplicated logic, strictly: search before you write any logic, not
  only a helper (a parse, a value check, a conversion, a storage read or
  write, a format, an error built). First the modules that own kinds of
  operation (Quran/API parsing, graphemes, quiz draws, progress storage,
  bilingual formatting, audio, versions, process execution), then the whole
  source by what the logic does: grep the operation's words and the names it
  touches, not only a function name you guess. Found: call it, or extend it
  in its module. Not found: write it once, in its owner. Never a second
  copy, nor the same algorithm in other words. If the owner is outside your
  card's files, say so in the report instead of copying it. The report
  names what you searched for and what you reused or extended; a duplicate
  the review finds sends the card back.
- A lesson card touches the shared registries (src/lessons/index.ts,
  src/animations/ids.ts, src/animations/index.ts) with one line each, and
  regenerates src/data/quran.json with `npm run fetch-quran`; never hand-edit
  that JSON (the reviewer regenerates it when rebasing).
- Docs move with the change (Code quality's docs row).
- Gates: the per-task tier below. Never run the heavy tier.
- Keep token use low: read the parts of files you need (grep, line
  ranges), pipe check output through tail/grep, never paste full logs.
- Leave no `until`/`while` sleep loops or background runs behind.
- Stop only your own processes, by their PID, never by name.
- Background tasks are registered: every background run (a command run in
  the background, a background agent, a server or program left running)
  gets a line in `C:/gitRepos/tajweed/.claude/background-tasks.md` (the main
  checkout's, whatever worktree you are in; local, not committed) the
  moment it starts: its id, what it runs, where, who started it and who
  closes it. Whoever closes it stops it or confirms it ended, then deletes
  its line. Close your own before your final report and say the file
  holds none of your lines.
- Before the final report, squash work-in-progress and debug commits into
  commits whose messages say what and why: the branch is merged as it
  stands.
- Final report: at most 15 lines: what changed, gate results as counts,
  anything unfinished or doubtful.

The reviewer (the main session) reviews, refactors, merges, runs the
heavy tier, pushes when the maintainer says so, and then closes the
finished cards' issues with their commits. A new roadmap card gets its
GitHub issue at once. Every card's review, before its merge, does three
things: checks the card is met and every "review" row of Code quality
holds; checks the agent followed this section (scope, no duplicated
logic: each new function or block grepped for an existing one, the gates it
claims, squashed commits, register, docs, its security report), naming a
broken rule in the card's note; and simplifies and refactors the diff even
when it passes (what the change does not need removed, a new helper moved
into its owner, copies merged, names made plain), the behaviour kept, the
card's gates rerun, and committed apart as "Review: ...".

A Codex agent (run by the reviewer with `codex exec -C <worktree> -s
workspace-write`) follows this section as written, except that its sandbox
writes only in its worktree: it starts no background runs, does not touch
the register, leaves its work uncommitted with the commit message at the
end of its report (the reviewer commits it: the worktree's git data is
outside the sandbox), and the gates outside the worktree (`npm run apk`,
the preview pass) are the reviewer's.

Gates:
- Every task: `npm run check` (oxlint with zero warnings, all vitest tests,
  `tsc -b` + production build with no warnings). For a lesson or UI card
  also: the new/changed tests in `src/**/*.test.ts(x)` assert the rendered
  data (colored rule spans, `lang`/`dir`, both languages present), not pixels.
- Every ~5 merged tasks, and before any push: `npm run check` on main after
  the merges; the full UI suite (`npm run test:ui`); a
  `npm run preview` pass over every lesson in Arabic and English, at phone
  width and with reduced motion; `npm run apk` builds.

## Checks that can be trusted

- Tests check data (output files, UI state), never pixels.
- No pass/fail depends on machine speed. Stop a run at a count, not by racing
  it. Wait for a command's own completion signal, never for "not busy". Timing
  becomes printed `perf:` lines, not failures. A slowness multiplier scales
  only safety timeouts.
- A sleep is never a synchronisation: a check waits for the condition itself
  (state, an event, an exit, a file), adding a signal to the test hook where
  none exists. A sleep stays only as the poll interval of such a wait, or as
  a lower bound proving something does not happen within a named interval,
  with its reason beside it. After a reload or navigation, mark the old page
  and wait for the new one.
- A check that was rerun and passed is reported as flaky, not silently passed.
- The program carries no code that exists only to measure or slow it.

## Hygiene

- Never a bare `git stash` (shared by every worktree); use a WIP commit.
- Commits: imperative subject, a body that says why, metric deltas, the
  repo's trailer.
- Never kill the maintainer's own running programs; never stop a process by
  name.
- Do not change generated Quran or matn data by hand.
- Anything run with root or a password (package installs) is the
  maintainer's to run.
- Save lasting workflow rules the maintainer gives as memories, and add the
  ones other agents need to this file.
- Clean up after yourself: delete what you created for a check or a run
  (temp folders, test repos, logs, probe files, build output not meant to be
  kept) before your final report, and say "none left" in it. Put scratch
  work in the system temp folder or the session scratchpad, never in the
  repo or beside it. Files meant to be kept are named in the report. Never
  delete what you did not create.
- Name a card with its title, never its ID alone: write "T12 Rename the
  loader" (ID and title) in every message, report, commit body and issue
  comment, so the maintainer can follow without looking the ID up.
