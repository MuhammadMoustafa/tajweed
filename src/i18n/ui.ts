import { formatNumber, type Bilingual, type Locale } from './bilingual'

/** Interface strings (not lesson content — that lives in src/lessons). */
export const ui = {
  appTitle: { ar: 'تجويد', en: 'Tajweed' },
  switchLanguage: { ar: 'English', en: 'العربية' },
  lessons: { ar: 'الدروس', en: 'Lessons' },
  backToLessons: { ar: 'العودة إلى الدروس', en: 'Back to lessons' },
  examples: { ar: 'أمثلة من القرآن', en: 'Examples from the Quran' },
  legend: { ar: 'دليل الألوان', en: 'Color guide' },
  listen: { ar: 'استمع', en: 'Listen' },
  pause: { ar: 'إيقاف', en: 'Pause' },
  replay: { ar: 'إعادة الحركة', en: 'Replay animation' },
  // AnimationPlayer (src/animations/player/AnimationPlayer.tsx)
  play: { ar: 'تشغيل', en: 'Play' },
  stepBack: { ar: 'الخطوة السابقة', en: 'Previous step' },
  stepForward: { ar: 'الخطوة التالية', en: 'Next step' },
  seek: { ar: 'موضع الحركة', en: 'Animation position' },
  speed: { ar: 'السرعة', en: 'Speed' },
  /** Template filled by formatTemplate with `{step}`/`{total}`. */
  stepOf: { ar: 'الخطوة {step} من {total}', en: 'Step {step} of {total}' },
  /** Pressed = the reciter's audio in clip steps (ClipStep.audio) is muted. */
  muteReciter: { ar: 'كتم صوت القارئ', en: 'Mute the reciter' },
  /** Followed by the reciter's name (WORD_RECITATION in src/data/quran.ts). */
  recitedBy: { ar: 'بصوت', en: 'Recited by' },
  /**
   * Template filled by formatTemplate with `{surah}` (its name), `{number}` (the surah's), `{ayah}`
   * and `{word}`: where a clip's word is. The name is for learners, the number for finding it.
   */
  wordRef: { ar: 'سورة {surah} ({number})، الآية {ayah}، الكلمة {word}', en: '{surah} ({number}), ayah {ayah}, word {word}' },
  /** Template filled by formatTemplate with `{surah}` (its name), `{number}` and `{ayah}`: an example's ayah. */
  verseRef: { ar: 'سورة {surah} ({number})، الآية {ayah}', en: '{surah} ({number}), ayah {ayah}' },
  notReviewed: {
    ar: 'هذا الدرس لم يُراجَع بعد من معلّم مُجاز.',
    en: 'This lesson has not yet been reviewed by a qualified teacher.',
  },
  /** RouteErrorBoundary: a page failed to load or render (e.g. its chunk is missing offline). */
  pageLoadFailed: {
    ar: 'تعذّر تحميل هذه الصفحة. تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.',
    en: "Couldn't load this page. Check your connection and try again.",
  },
  retry: { ar: 'إعادة المحاولة', en: 'Try again' },
  /** AyahExample: the ayah's audio could not start or stopped with an error. */
  audioFailed: {
    ar: 'تعذّر تشغيل هذه الآية. تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.',
    en: "Couldn't play this ayah. Check your connection and try again.",
  },
  lessonNotFound: { ar: 'الدرس غير موجود.', en: 'Lesson not found.' },
  quizTitle: { ar: 'اختبر نفسك', en: 'Practice quiz' },
  checkAnswers: { ar: 'تحقق من الإجابات', en: 'Check answers' },
  answerAllFirst: { ar: 'أجب عن الأسئلة المميَّزة أولًا', en: 'Answer the highlighted questions first' },
  notAnsweredYet: { ar: 'لم تُجب عن هذا السؤال بعد', en: 'Not answered yet' },
  testAgain: { ar: 'اختبر نفسك مرة أخرى', en: 'Test yourself again' },
  testNewQuestions: { ar: 'اختبر نفسك بأسئلة جديدة', en: 'Test yourself with new questions' },
  quizCorrect: { ar: 'إجابة صحيحة!', en: 'Correct!' },
  quizIncorrect: { ar: 'إجابة غير صحيحة.', en: 'Not quite.' },
  yourScore: { ar: 'نتيجتك', en: 'Your score' },
  /** Under the score of a passing attempt (progress.ts `passesQuiz`), which marks the lesson learned. */
  quizPassed: {
    ar: 'أحسنت! نجحت في الاختبار.',
    en: 'Well done! You passed.',
  },
  /** Template under a failing score of a lesson not yet learned. */
  quizNeeded: { ar: 'تحتاج إلى {needed} من {total} لإتمام الدرس.', en: 'You need {needed} of {total} to complete the lesson.' },
  /** The three groups of a tap answer's letters after Check (Quiz.tsx TapQuestion). */
  foundLetters: { ar: 'أصبت', en: 'found' },
  missedLetters: { ar: 'فاتك', en: 'missed' },
  wrongLetters: { ar: 'ليس عليه الحكم', en: 'does not have the rule' },
  tapVerdictFound: { ar: 'إجابة غير صحيحة: وجدت {found} من {total}', en: 'Not correct: you found {found} of {total}' },
  tapVerdictExtra: { ar: '، واخترت {extra}', en: ', and chose {extra}' },
  testYourself: { ar: 'اختبر نفسك', en: 'Test yourself' },
  stepNext: { ar: 'التالي', en: 'Next' },
  stepProgress: { ar: 'تقدّمك في الدرس', en: 'Your progress in the lesson' },
  stepCheck: { ar: 'تحقّق:', en: 'Check:' },
  stepRight: { ar: 'أحسنت', en: 'Well done' },
  stepWrong: { ar: 'حاول مرة أخرى', en: 'Try again' },
  // The decision tree of a lesson (DecisionTreeWidget).
  treeSummary: { ar: 'الملخّص', en: 'Summary' },
  treeQuiz: { ar: 'اختبر نفسك', en: 'Test yourself' },
  weightTafkheem: { ar: 'مفخَّمة', en: 'Heavy' },
  weightTarqeeq: { ar: 'مرقَّقة', en: 'Light' },
  weightEither: { ar: 'وجهان', en: 'Either way' },
  treeWhichRule: { ar: 'فما حكم الراء؟', en: 'So what is the rule for the ra?' },
  treeChoose: { ar: 'اختر', en: 'Choose' },
  treeRight: { ar: 'صحيح', en: 'Correct' },
  /** Template filled by formatTemplate with `{answer}`. */
  treeWrong: { ar: 'الصواب: {answer}', en: 'The right answer: {answer}' },
  treeRestart: { ar: 'من جديد', en: 'Start again' },
  closeSheet: { ar: 'إغلاق', en: 'Close' },
  /** Template filled by formatTemplate with `{title}`, the lesson's. */
  goToLesson: { ar: 'اذهب إلى درس {title}', en: 'Go to the lesson: {title}' },
  /** Template filled by formatTemplate with `{surah}` (its name) and `{ayah}`: a short reference. */
  shortRef: { ar: '{surah} {ayah}', en: '{surah} {ayah}' },
  backToLesson: { ar: 'العودة إلى الدرس', en: 'Back to the lesson' },
  quizScope: {
    ar: 'أسئلة في أحكام هذا الدرس وحده، من أمثلته ومن آيات القرآن.',
    en: 'Questions on this lesson’s rules only, from its examples and from ayat of the Quran.',
  },
  quizSurahScope: {
    ar: 'أسئلة في آيات سور هذا الدرس وحدها.',
    en: 'Questions on the ayat of this lesson’s surahs only.',
  },
  // The full review (#/review, src/components/ReviewPage.tsx) and its card on the home page.
  reviewTitle: { ar: 'مراجعة شاملة', en: 'Full review' },
  reviewCardText: { ar: 'أسئلة من كل الأحكام لتنشيط ذاكرتك.', en: 'Questions on all the rules, to refresh your memory.' },
  startReview: { ar: 'ابدأ المراجعة', en: 'Start the review' },
  reviewIntro: {
    ar: 'أسئلة من آيات القرآن كله لتنشيط ذاكرتك.',
    en: 'Questions on ayat from across the Quran, to refresh your memory.',
  },
  reviewScope: { ar: 'الأحكام', en: 'Rules' },
  reviewAll: { ar: 'الكل', en: 'All' },
  reviewLearned: { ar: 'ما تعلّمته', en: 'Learned' },
  reviewNothingLearned: {
    ar: 'لم تتعلّم أي درس بعد، فالمراجعة تشمل كل الأحكام.',
    en: 'No lesson is marked as learned yet, so the review covers all the rules.',
  },
  reviewNoQuestions: {
    ar: 'لا أسئلة في الدروس التي تعلّمتها بعد. اختر «الكل».',
    en: 'The lessons you have learned have no questions yet. Choose “All”.',
  },
  reviewGoOver: { ar: 'راجع هذه الدروس', en: 'Go over these lessons' },
  reviewNoneMissed: { ar: 'لم تُخطئ في أي سؤال. أحسنت!', en: 'You missed nothing. Well done!' },
  newQuestions: { ar: 'أسئلة جديدة', en: 'New questions' },
  loadingQuiz: { ar: 'جارٍ تحميل الأسئلة…', en: 'Loading questions…' },
  /** Template for a generated tap question; `{rule}` is filled by withRuleName. */
  quizTapPrompt: { ar: 'اضغط على كل حرف عليه هذا الحكم: {rule}', en: 'Tap every letter with this rule: {rule}' },
  quizIzharPrompt: {
    ar: 'أين الإظهار في هذه الآية؟ اضغط على كل نون ساكنة أو تنوين فيه إظهار.',
    en: 'Where is izhar in this ayah? Tap every noon sakinah or tanween that has izhar.',
  },
  quizReadOn: {
    ar: 'ما بعد رقم الآية هو أول الآية التالية: اقرأ موصولًا.',
    en: 'The words after the ayah number begin the next ayah: read on into them.',
  },
  quizMergedPrompt: { ar: 'اضغط على كل حرف يُدغم في الحرف الذي بعده: {rule}', en: 'Tap every letter that merges into the letter after it: {rule}' },
  quizSilentPrompt: { ar: 'اضغط على كل حرف يُكتب ولا يُقرأ أبدًا (غير همزة الوصل واللام الشمسية)', en: 'Tap every letter that is written but never read (not counting connecting hamzas and sun lams)' },
  quizStopSignPrompt: { ar: 'اضغط على كل حرف فوقه علامة وقف', en: 'Tap every letter that carries a stop sign' },
  quizSpecialPrompt: { ar: 'اضغط على كل حرف في هذه الآية له قراءة خاصّة تعلّمتَها في الدرس', en: 'Tap every letter in this ayah whose special reading you learned in this lesson' },
  // Heavy and light: the prompt says whether every letter is meant, or only the ra.
  quizHeavyPrompt: { ar: 'اضغط على كل حرف مفخَّم في الآية، من أي الحروف كان', en: 'Tap every heavy letter in the ayah, whichever letter it is' },
  quizLightPrompt: { ar: 'اضغط على كل حرف مرقَّق في الآية، من أي الحروف كان', en: 'Tap every light letter in the ayah, whichever letter it is' },
  quizHeavyRaPrompt: { ar: 'اضغط على كل راء مفخَّمة', en: 'Tap every heavy ra' },
  quizLightRaPrompt: { ar: 'اضغط على كل راء مرقَّقة', en: 'Tap every light ra' },
  highlightedPart: { ar: 'الموضع الملوَّن', en: 'Highlighted part' },
  wordNumber: { ar: 'الكلمة', en: 'word' },
  quizRulePrompt: { ar: 'ما الحكم عند الموضع الملوَّن؟', en: 'Which rule applies at the highlighted part?' },
  showFullAyah: { ar: 'عرض الآية كاملة', en: 'Show the full ayah' },
  showLess: { ar: 'عرض أقل', en: 'Show less' },
  showExcerpt: { ar: 'عرض الموضع فقط', en: 'Show only this part' },
  previousLesson: { ar: 'الدرس السابق', en: 'Previous lesson' },
  nextLesson: { ar: 'الدرس التالي', en: 'Next lesson' },
  lessonNavigation: { ar: 'التنقل بين الدروس', en: 'Lesson navigation' },
  markedAsLearned: { ar: 'تم التعلّم', en: 'Learned' },
  /** Template for the lesson-list progress summary; `{learned}`/`{total}` are filled by formatLearnedCount. */
  learnedCount: { ar: '{learned} من {total} تم تعلّمها', en: '{learned} of {total} learned' },
  advancedHeading: { ar: 'متقدّم', en: 'Advanced' },
  advancedNote: {
    ar: 'تعمّق اختياري بعد أن تُتقن الدروس الأساسية.',
    en: 'Optional extra depth, best after the core lessons.',
  },
  /** Template for a unit header's number on the home list; `{n}` is filled by formatTemplate. */
  unitNumber: { ar: 'الوحدة {n}', en: 'Unit {n}' },
  /** MatnPanel's <summary>: shown identically in both locales, so either reader recognizes it. */
  matnPanelSummary: {
    ar: 'من المتن · From the classical texts',
    en: 'من المتن · From the classical texts',
  },
  matnSource: { ar: 'المصدر', en: 'Source' },
  /** Prefix before a matn line's number, e.g. "البيت ٢٤" / "Line 24". */
  matnLine: { ar: 'البيت', en: 'Line' },
  matnTuhfaTitle: { ar: 'تحفة الأطفال', en: 'Tuhfat al-Atfal' },
  matnJazariyyaTitle: { ar: 'المقدمة الجزرية', en: 'Al-Muqaddimah al-Jazariyyah' },
  /** Shown in a poem's own block of the matn panel when that poem has no section on the lesson's
   * rule (the other poem's block, shown right beside it, is expected to cover it instead). */
  matnNotCovered: {
    ar: 'ليس في هذا المتن باب يتناول هذا الحكم.',
    en: 'This text has no section on this rule.',
  },

  // Progress page (#/progress) and home-card states (src/components/ProgressPage.tsx, LessonList.tsx)
  progressTitle: { ar: 'التقدّم', en: 'Progress' },
  progressEmpty: {
    ar: 'لم تبدأ التعلّم بعد. افتح أحد الدروس لتبدأ.',
    en: "You haven't started learning yet. Open a lesson to begin.",
  },
  /** Template for a lesson's attempt count; `{count}` is filled by formatAttemptsCount. */
  attemptsCount: { ar: '{count} محاولة', en: '{count} attempts' },
  noAttemptsYet: { ar: 'لا محاولات بعد', en: 'No attempts yet' },
  bestScore: { ar: 'أفضل نتيجة', en: 'Best score' },
  lastScore: { ar: 'آخر نتيجة', en: 'Last score' },
  ruleAccuracyHeading: { ar: 'الدقة حسب كل حكم', en: 'Accuracy by rule' },
  ruleAccuracyEmpty: {
    ar: 'لا توجد بيانات بعد. اختبر نفسك في أي درس لرؤية دقتك هنا.',
    en: 'No data yet. Take a quiz in any lesson to see your accuracy here.',
  },
  resetProgress: { ar: 'إعادة ضبط التقدّم', en: 'Reset progress' },
  resetConfirmQuestion: {
    ar: 'هل تريد حذف كل بيانات التقدّم؟ لا يمكن التراجع عن هذا.',
    en: 'Delete all progress data? This cannot be undone.',
  },
  resetConfirmYes: { ar: 'نعم، إعادة الضبط', en: 'Yes, reset' },
  cancel: { ar: 'إلغاء', en: 'Cancel' },
  // Lesson-card states on the home page: color is never the only signal (each also gets this text).
  // The "learned" state reuses ui.markedAsLearned (same meaning as the lesson page's label).
  cardStateNotLearned: { ar: 'لم يُتعلَّم بعد', en: 'Not learned yet' },
  quizNotPassed: { ar: 'لم تُجتَز', en: 'Not passed' },
  nextLessonBadge: { ar: 'التالي', en: 'Next' },
  // Lesson-card primary action (label follows the card's state).
  startLessonAction: { ar: 'ابدأ الدرس', en: 'Start lesson' },
  /** A card's action once the lesson is started (its quiz taken) or learned (maintainer, 2026-09-29). */
  reviewLessonAction: { ar: 'راجع الدرس', en: 'Review lesson' },
  // Lesson-card quiz side panel (src/components/LessonCard.tsx).
  takeQuizButton: { ar: 'ابدأ الاختبار', en: 'Take the quiz' },
  retryQuizButton: { ar: 'إعادة الاختبار', en: 'Retry quiz' },
  // The letters page (#/letters, src/components/LettersPage.tsx) and a letter's card (LetterView.tsx).
  lettersTitle: { ar: 'الحروف', en: 'Letters' },
  lettersIntro: {
    ar: 'الحروف تسعة وعشرون، لكل حرف بطاقة: مخرجه مرسومًا على الفم، وصفاته، وكلمة من القرآن تسمعه فيها بصوت الشيخ الحصري. والهمزة والألف حرفان مختلفان في المخرج، فلكلٍّ منهما بطاقة.',
    en: 'There are 29 letters, each with a card: its makhraj drawn on the mouth, its qualities, and a Quran word to hear it in, recited by Sheikh al-Husary. Hamzah and alif are two letters with different makharij, so each has its own card.',
  },
  openLetterAction: { ar: 'تعلّم نطقه', en: 'Learn to say it' },
  backToLetters: { ar: 'العودة إلى الحروف', en: 'Back to the letters' },
  letterNotFound: { ar: 'الحرف غير موجود.', en: 'Letter not found.' },
  lettersNotReviewed: {
    ar: 'بطاقات الحروف لم تُراجَع بعد من معلّم مُجاز.',
    en: 'These letter cards have not yet been reviewed by a qualified teacher.',
  },
  letterMakhraj: { ar: 'المخرج', en: 'Makhraj: where it comes from' },
  letterArea: { ar: 'الموضع', en: 'Area' },
  letterPoint: { ar: 'المخرج بالتحديد', en: 'Exact point' },
  letterSifat: { ar: 'الصفات', en: 'Qualities (sifat)' },
  letterPairedSifat: { ar: 'صفة من كل زوج من الصفات المتضادة', en: 'One quality from each pair of opposites' },
  letterSingleSifat: { ar: 'صفات خاصة ببعض الحروف', en: 'Qualities only some letters have' },
  /** Followed by the lesson's title. */
  moreInLesson: { ar: 'المزيد في درس', en: 'More in the lesson' },
  /** The home page's button to the next lesson; `{title}` is the lesson's title. */
  continueLesson: { ar: 'تابع: {title}', en: 'Continue: {title}' },
  cardStateLegend: {
    ar: 'أخضر: تم التعلّم · حدّ ذهبي: الدرس التالي المقترح',
    en: 'Green: learned · Gold border: suggested next lesson',
  },
  // Header navigation (src/components/SiteHeader.tsx) and the About page (#/about; AboutPage.tsx)
  siteNav: { ar: 'التنقّل الرئيسي', en: 'Main navigation' },
  // The header's Update button (src/update/UpdateButton.tsx) while a newer release is put off with Later.
  updateButton: { ar: 'تحديث', en: 'Update' },
  updateButtonDownloading: { ar: 'جارٍ التنزيل…', en: 'Downloading…' },
  updateButtonInstalling: { ar: 'جارٍ التثبيت…', en: 'Installing…' },
  aboutTitle: { ar: 'عن التطبيق', en: 'About' },
  reportIssue: { ar: 'الإبلاغ عن مشكلة', en: 'Report an issue' },
  reportByEmail: { ar: 'أو بالبريد', en: 'or by email' },
  contactEmail: { ar: 'البريد', en: 'Email' },
  githubProfile: { ar: 'حسابي على GitHub', en: 'GitHub profile' },
  sourceCode: { ar: 'الشيفرة المصدرية', en: 'Source code' },
  aboutWhatTitle: { ar: 'ما هذا التطبيق', en: 'What this app is' },
  aboutWhat: {
    ar: 'دورة مجانية في التجويد للمبتدئين، برواية حفص عن عاصم، بالعربية والإنجليزية.',
    en: 'A free beginner tajweed course in the riwayah of Hafs ʿan ʿAsim, in Arabic and English.',
  },
  aboutSourcesTitle: { ar: 'المصادر والشكر', en: 'Sources and credits' },
  /** Template filled with `{reciter}` (WORD_RECITATION). */
  aboutQuranText: {
    ar: 'نص مصحف المدينة برواية حفص (مجمّع الملك فهد لطباعة المصحف الشريف)، وأحكام التلوين، وأسماء السور، وتلاوة الكلمات في الرسوم والأمثلة المختصرة بصوت {reciter}، من:',
    en: 'The text of the Madinah mushaf (riwayah of Hafs, King Fahd Complex), the tajweed coloring, the surah names, and the word recitations in the clips and shortened examples by {reciter}, from:',
  },
  /** Template filled with `{reciter}` (WORD_RECITATION). */
  aboutAyahAudio: {
    ar: 'تلاوة الآيات في الأمثلة بصوت {reciter}، من:',
    en: 'The ayah recitations in the examples by {reciter}, from:',
  },
  aboutPoems: {
    ar: 'المتنان (تحفة الأطفال والمقدمة الجزرية)، من:',
    en: 'The two poems (Tuhfat al-Atfal and al-Muqaddimah al-Jazariyyah), from:',
  },
  aboutQuranFont: {
    ar: 'خط المصحف: «حفص» العثماني من مجمّع الملك فهد لطباعة المصحف الشريف، ويُوزَّع مجانًا دون تعديل:',
    en: 'Quran font: KFGQPC Hafs Uthmanic Script by the King Fahd Glorious Quran Printing Complex, distributed free of charge and unmodified:',
  },
  aboutFonts: {
    ar: 'خطوط الواجهة: نوتو نسخ عربي ونوتو سانس، برخصة الخطوط المفتوحة من SIL:',
    en: 'Interface fonts: Noto Naskh Arabic and Noto Sans, via @fontsource, under the SIL Open Font License:',
  },
  aboutFontLicense: { ar: 'نص الرخصة', en: 'License text' },
  aboutReviewTitle: { ar: 'حالة المراجعة', en: 'Review status' },
  aboutReview: {
    ar: 'تُراجَع الدروس عند معلّم مُجاز في التجويد. وإلى أن يتمّ ذلك يعرض كل درس تنبيه «لم يُراجَع بعد».',
    en: 'The lessons are being checked by a qualified tajweed teacher. Until then, each lesson shows a "not yet reviewed" notice.',
  },
  aboutVersionTitle: { ar: 'الإصدار والتحديثات', en: 'Version and updates' },
  aboutContactTitle: { ar: 'تواصل وإبلاغ', en: 'Contact and reporting' },
  aboutContactHint: {
    ar: 'يحمل الإبلاغ رقم الإصدار والصفحة واللغة والمنصة فقط، ولا شيء شخصي.',
    en: 'A report carries only the app version, page, language and platform: nothing personal.',
  },
  // App version and updates (src/update/): the banner (APK only) and UpdateStatus.
  /** Template filled by formatTemplate with `{version}`, e.g. "0.2.0" (kept in Latin digits). */
  appVersion: { ar: 'الإصدار {version}', en: 'Version {version}' },
  /** Template filled by formatTemplate with `{version}`. */
  updateAvailable: { ar: 'يتوفّر إصدار جديد: {version}', en: 'A new version is available: {version}' },
  updateDownload: { ar: 'تنزيل', en: 'Download' },
  updateDownloading: { ar: 'جارٍ تنزيل التحديث…', en: 'Downloading the update…' },
  updateInstall: { ar: 'تثبيت', en: 'Install' },
  updateInstalling: { ar: 'أكمِل التثبيت في نافذة أندرويد.', en: "Finish the installation in Android's window." },
  updateAllowInstall: {
    ar: 'لا يسمح أندرويد لهذا التطبيق بتثبيت التحديثات بعد. افتح الإعداد وفعّل «السماح من هذا المصدر» ثم ارجع إلى هنا.',
    en: 'Android does not let this app install updates yet. Open the setting, turn on "Allow from this source", then come back here.',
  },
  updateOpenSetting: { ar: 'فتح الإعداد', en: 'Open the setting' },
  updateFailed: {
    ar: 'لم يُثبَّت التحديث. حاول مرة أخرى أو نزّله بالمتصفّح.',
    en: 'The update was not installed. Try again, or download it in the browser.',
  },
  updateDownloadInBrowser: { ar: 'التنزيل بالمتصفّح', en: 'Download in the browser' },
  updateLater: { ar: 'لاحقًا', en: 'Later' },
  checkForUpdates: { ar: 'البحث عن تحديث', en: 'Check for updates' },
  checkingForUpdates: { ar: 'جارٍ البحث…', en: 'Checking…' },
  upToDate: { ar: 'لديك أحدث إصدار.', en: 'You have the latest version.' },
  updateCheckFailed: {
    ar: 'تعذّر البحث عن تحديث. تأكّد من اتصالك بالإنترنت ثم حاول مرة أخرى.',
    en: 'Could not check for updates. Check your internet connection and try again.',
  },
} satisfies Record<string, Bilingual>

/** Fills a `{rule}` template (e.g. `ui.quizTapPrompt`) with a rule's name, in both languages. */
export const withRuleName = (template: Bilingual, name: Bilingual): Bilingual => ({
  ar: template.ar.replace('{rule}', name.ar),
  en: template.en.replace('{rule}', name.en),
})

/**
 * Fills a template's `{name}` slots: numbers in the locale's own digits (via formatNumber, so
 * Arabic renders Arabic-Indic numerals), e.g. `ui.stepOf` → "Step 2 of 5" / "الخطوة ٢ من ٥";
 * strings (already in the locale, e.g. a surah's name) as they are.
 */
export function formatTemplate(locale: Locale, template: Bilingual, values: Record<string, number | string>): string {
  return template[locale].replace(/\{(\w+)\}/g, (slot, name: string) => {
    if (!(name in values)) return slot
    const value = values[name]
    return typeof value === 'number' ? formatNumber(locale, value) : value
  })
}

/** "3 of 20 learned" / "٣ من ٢٠ تم تعلّمها". */
export function formatLearnedCount(locale: Locale, learned: number, total: number): string {
  return formatTemplate(locale, ui.learnedCount, { learned, total })
}

/** "3 attempts" / "٣ محاولة" (see ui.attemptsCount). */
export function formatAttemptsCount(locale: Locale, count: number): string {
  return formatTemplate(locale, ui.attemptsCount, { count })
}

/** "2 extra letters" / "حرفين زائدين": the count of a tap answer's wrong picks, with Arabic's forms for 1, 2, 3–10 and more. */
export function formatExtraLetters(locale: Locale, count: number): string {
  if (locale === 'en') return `${formatNumber(locale, count)} extra ${count === 1 ? 'letter' : 'letters'}`
  if (count === 1) return 'حرفًا زائدًا'
  if (count === 2) return 'حرفين زائدين'
  if (count <= 10) return `${formatNumber(locale, count)} أحرف زائدة`
  return `${formatNumber(locale, count)} حرفًا زائدًا`
}

/**
 * The verdict under a tap question after Check: "Correct!", or what was found and what was wrongly
 * picked, e.g. "Not correct: you found 5 of 6, and chose 1 extra letter." (Arabic digits in Arabic).
 */
export function tapVerdict(locale: Locale, counts: { found: number; total: number; extra: number }): string {
  const { found, total, extra } = counts
  if (found === total && extra === 0) return ui.quizCorrect[locale]
  const base = formatTemplate(locale, ui.tapVerdictFound, { found, total })
  const chose = extra === 0 ? '' : formatTemplate(locale, ui.tapVerdictExtra, { extra: formatExtraLetters(locale, extra) })
  return `${base}${chose}.`
}

/** "6/8" / "٦/٨" for a quiz attempt's score, in the locale's own digits. Shared by the lesson
 *  card's grade side panel (src/components/LessonCard.tsx) and the progress page's score rows
 *  (src/components/ProgressPage.tsx) so both format a score the same way. */
export function formatScore(locale: Locale, score: { correct: number; total: number }): string {
  return `${formatNumber(locale, score.correct)}/${formatNumber(locale, score.total)}`
}
