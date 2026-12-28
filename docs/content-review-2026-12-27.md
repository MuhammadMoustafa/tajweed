# Content review, 2026-12-27 (T46 Review the lessons and questions, issue #78)

Scope: every lesson file (prose, example notes, matn notes, authored quiz
questions) and the animation captions. Every mark index was checked against the
verse markup; the quizzes were drawn with 400 seeds at each difficulty (no
duplicate question or duplicate option inside one attempt was found). No Quran or
matn text was typed or edited. Paths are under `src/`; "both" means the Arabic
and English strings were changed together. Lessons stay `reviewed: false` until a
teacher has read them.

## Wrong statements

| File | Before | After | Reason |
| :--- | :--- | :--- | :--- |
| lessons/natural-madd.ts, muttasil-munfasil.ts, madd-lazim.ts (matn notes) | Jazariyyah line 69 names four kinds of madd, the fourth being natural madd ("qasr") | Three kinds (lazim, wajib, jaiz); lengthening and shortening are both established for jaiz | The line's "qasr" is a ruling of the jaiz madd, not a fourth kind |
| lessons/madd-lazim.ts | The other opening letters, alif included, have two-letter names; Arabic said "harakatayn harakatayn" inside the six-count sentence; English "last ayah's last word" | Alif's name has three letters with no madd letter; stray words removed; "the last word of the ayah" | Wrong fact and typos |
| lessons/izhar.ts (en) | "extra silent noon"; "hamza, ha, ain, ha" | "extra noon sakinah"; "hamzah, ha, ʿayn, ḥa" | The two ha letters could not be told apart |
| lessons/ikhfa.ts (summary) | Izhar is "clear, with no ghunnah" | The noon is clear and its ghunnah is not stretched | Contradicted the izhar and ghunnah-levels lessons |
| lessons/iqlab.ts | Small meem always above the noon or tanween; a note quoted a Quran word | Also below with kasra tanween; the note gives the word's position | 74:38 style tanween; no Quran text in notes |
| lessons/idgham-letters.ts | The two letters are always in two words; 109:4 dal is at the end of a word; 2:60 "seventh word" | Usually two words, sometimes one; dal and ta are inside the last word; "the colored ba" | 77:20 and 109:4 are inside one word; the word count was off for a reader |
| lessons/foundations-shaddah-tanween.ts | Tanween fath always becomes an alif when stopping | Except on a ta marbutah | Missing exception |
| lessons/ra.ts, animations/RaClips.tsx | A sakin istiʿla letter before the sakin ra makes it heavy | With a kasra before that istiʿla letter both ways are allowed; 103:1 note gives the fatha as the reason | Wrong rule |
| lessons/hamzat-wasl.ts, animations/HamzatWasl.tsx | "third letter has a damma"; 96:1 note named one wasl hamza; 72:20 and 83:30 notes identical, 72:20's waw treated as plural | "an original damma"; both hamzas; 72:20's waw is part of the verb | Wrong or incomplete |
| lessons/finer-idgham.ts (matn notes) | Idgham with ghunnah into all four letters is incomplete | Incomplete into waw and ya, complete into meem and noon | Wrong rule |
| lessons/sifat.ts (108:1) | Kaf at the start of the third word | Kaf after al- | The word starts with al- |
| lessons/finer-tafkhim.ts (101:1) | Qaf at the start of the ayah | Qaf after al- | Same |
| lessons/practice-fatiha.ts (1:2) | Connecting hamza at the start | In the last word | The starting hamza is not colored |
| lessons/heavy-light.ts (1:6, 108:1) | The light color is "green"; "two letters" | Blue-green; no count | Green is the ghunnah color |
| lessons/muttasil-munfasil.ts (74:1, ar) | "لا فرق بينهما في رسم المصحف" | "لا فاصل بينهما" | Arabic and English disagreed |

## Quiz bugs

| File | Before | After | Reason |
| :--- | :--- | :--- | :--- |
| lessons/idgham.ts | Tap 99:7: two places, one of them needing three letters including a silent alif | Tap 106:4, the two letters, named in the prompt | A right-looking answer was marked wrong |
| lessons/ikhfa.ts | "the letter that carries ikhfa", two letters needed | "the two letters of ikhfa" | Same |
| lessons/lam-rules.ts (ar) | "the moon lam", two needed | "the two moon lams" | Same |
| lessons/practice-asr-kawthar.ts | "every letter written but not pronounced" | "every alif after a plural waw that is not pronounced" | Wasl hamzas and sun lams are also not pronounced |

## Repetitions removed

| File | Removed or replaced | Reason |
| :--- | :--- | :--- |
| lessons/idgham-letters.ts | Last section "What to look for"; its one new sentence moved to the introduction | Repeated the introduction and mithlayn |
| lessons/makharij.ts | Khayshum question | Same question in the khayshum lesson |
| lessons/practice-fatiha.ts | Tap 1:7 and the ʿarid counts question, replaced by tap 1:6 (sun lam) and "which ayah has a necessary madd?" | Same as madd-lazim and other-madd |
| lessons/practice-ikhlas-falaq.ts | Tap 112:3 replaced by tap 112:4 (idgham without ghunnah) | Same as qalqalah |
| lessons/practice-nas.ts | Ghunnah count question replaced by the lam of the ayah endings | Same as ghunnah |
| lessons/waqf.ts, heavy-light.ts, qalqalah.ts | One question each | Near-identical to another lesson's, or answered by the question beside it |
| lessons/qalqalah.ts | Example 113:1 replaced by 96:1 | Its note said the same as 112:1's |
| lessons/makharij-halq.ts | 112:1, 1:2, 1:7, 114:4 replaced by 106:4, 113:5, 113:3 | Repeated the introduction and other chapters |
| lessons/makharij-lisan.ts | 112:1 replaced by 113:1, 1:7 by 1:6 | Same |
| lessons/makharij-shafatan.ts | 1:2 replaced by 111:2 | Same |
| lessons/makharij-khayshum.ts | 108:1, 78:1, 114:6 replaced by 94:5, 102:8 | Same as the ghunnah lesson |

## Kept on purpose

- The four practice lessons share the same sections (`PRACTICE_SECTIONS`).
- "In short" recap sections (other-madd, badal-silah, ikhfa).
- The finer-levels lessons and practice surahs reuse ayat with a new point.
- The same animation at lesson and section level: T43's card.

## For the teacher (not changed)

- madd-lazim: the wording for ʿayn in the opening letters (leen, 4 or 6).
- 10:51: the second accepted reading (tas-hil) of the question hamzah with al-.
- 77:20: complete or also incomplete idgham (Jazariyyah line 46 mentions a difference).
- finer-tafkhim: which level model to use for a sakin heavy letter.
- imalah-tashil-ishmam: rawm in Yusuf 11 described as ikhtilas.
- ra: the two ways after a kasra and a sakin istiʿla letter (new wording above).

## Outside this card

- Quiz drawing (T44): one attempt often asks about the same ayah twice with
  different rules, mostly in the practice lessons, lam-rules and other-madd.

## Second pass (T55 Content review before 0.2.5)

Read every lesson in both languages, drew 300 attempts per lesson per
difficulty and 1,000 full reviews per difficulty, and checked every verse in
quran.json and the quiz pool for letters the API leaves untagged.

### Quiz generator (fixed in quiz/draw.ts, with tests)

| Found | Fix |
| :--- | :--- |
| "Tap every letter with this rule" marked correct taps wrong: natural madd written with a full letter is never tagged; a doubled noon or meem made by idgham is not tagged ghunnah; a verse-initial hamzat al-wasl, some silent alifs and maddah signs are untagged | No generated tap question on such a verse, and never for natural madd (`taggedEvery`, tajweed/derived.ts) |
| "Silent letter" offered as a wrong answer for a sun lam or wasl hamza; "Ghunnah" beside idgham into noon or meem | No longer offered |
| "Which rule?" with the option "A special word in Hafs" | Hafs special words are tapped only |
| Unclear tap prompts for merges, silent letters, stop signs and Hafs words | Each says which letters to tap |
| An extra authored tap question could repeat one already asked from an example | Skipped |

### Lessons and authored questions (both languages)

- foundations: the alphabet question now asks for the tajweed count (28 was defensible).
- ghunnah: two questions that repeated the khayshum lesson replaced by one on stopping.
- idgham: the mirror-image "without ghunnah" question (each gave the other away) replaced.
- muttasil-munfasil: the question answered by another's options replaced; the "one length" section shortened.
- sad-seen, hafs-two-ways: questions said "the colored word" but show no verse.
- finer-ghunnah: the izhar section repeated the one above it; merged.
- other-madd, badal-silah: "our source" (unclear) is now "the app".
- madd-lazim matn note: "this line" for a range of lines. practice-nas: the madd length was said twice. ghunnah-levels matn note: Arabic agreement.

### Reported, not edited (heavy-light was being changed by the alif section's author)

- The heavy-light summary says seven letters are heavy and the rest light, though ra, the lam of Allah and alif vary.
- heavy-light lists ra, the lam of Allah and alif twice: at the end of "The seven heavy letters" and in "All the other letters".

### For the teacher

- Whether an idgham into noon or meem should also count as a "ghunnah letter" when a learner taps.
- Natural madd now has only "which rule?" questions from verses; at that lesson some wrong options are unrelated rules.
- The silent alif after tanween fath is not colored and is not asked about.
