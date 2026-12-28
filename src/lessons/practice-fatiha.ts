import type { Lesson, LessonSection } from './types'

/**
 * The two sections every lesson of the practice unit shares after its own introduction: how to
 * practise a surah with the colored text, and what happens at the end of each ayah.
 */
export const PRACTICE_SECTIONS: LessonSection[] = [
  {
    heading: { ar: 'كيف تتدرّب', en: 'How to practise' },
    body: {
      ar: 'استمع إلى الآية أولًا، ثم اقرأها مع التلاوة، ثم وحدك. عند كل حرف ملوَّن سمِّ الحكم قبل أن تنظر إلى مفتاح الألوان، ثم تحقّق من اسمه ولونه فيه، وارجع إلى درس الحكم إن نسيته. بعض الأحكام لا تُلوَّن، كالإظهار واللام القمرية وتفخيم حروف الاستعلاء وكثير من المدود الطبيعية، فطبّقها أيضًا وأنت تقرأ.',
      en: 'Listen to the ayah first, then read along with the recitation, then on your own. At each colored letter, name the rule before you look at the color key, then check its name and color there, and go back to the rule’s lesson if you have forgotten it. Some rules are not colored, such as izhar, the moon lam, the heaviness of the raised letters and many natural madds: apply them as you read all the same.',
    },
  },
  {
    heading: { ar: 'عند أواخر الآيات', en: 'At the end of each ayah' },
    body: {
      ar: 'قِف على آخر كل آية بتسكين الحرف الأخير. إن كان قبله حرف مدّ فهو مدّ عارض للسكون: حركتان أو أربع أو ست، والتزم طولًا واحدًا في السورة كلها. وإن كان الحرف الأخير من حروف القلقلة فقلقلته كبرى.',
      en: 'Stop at the end of each ayah with a sukun on the last letter. If a madd letter comes before it, that is a madd ʿarid lis-sukun of 2, 4 or 6 counts: keep one length throughout the surah. If the last letter is a qalqalah letter, its qalqalah is major.',
    },
  },
]

export const practiceFatiha: Lesson = {
  id: 'practice-fatiha',
  order: 9,
  unit: 'practice',
  quizOnItsSurahs: true,
  title: { ar: 'تطبيق: سورة الفاتحة', en: 'Practice: al-Fatiha' },
  summary: {
    ar: 'اقرأ الفاتحة آيةً آية، وسمِّ كل حكم ملوَّن تعلّمته.',
    en: 'Read al-Fatiha ayah by ayah and name every colored rule you have learned.',
  },
  sections: [
    {
      body: {
        ar: 'الفاتحة تُقرأ في كل ركعة، فهي أولى السور بالإتقان. لا حكم جديد في هذا الدرس: نجمع ما تعلّمناه في سورة واحدة.',
        en: 'Al-Fatiha is recited in every rakʿah, so it is the first surah to get right. This lesson adds no new rule: it brings together what you have learned, in one surah.',
      },
    },
    ...PRACTICE_SECTIONS,
  ],
  // Every rule the API tags in these seven ayat (practice.test.ts checks it against quran.json).
  focusRules: ['madda_necessary', 'madda_permissible', 'madda_normal', 'ham_wasl', 'laam_shamsiyah'],
  examples: [
    {
      verseKey: '1:1',
      note: {
        ar: 'همزات وصل، ولام شمسية لا تُنطق مرتين، ومدّ طبيعي، ومدّ عارض للسكون عند الوقف على آخرها.',
        en: 'Connecting hamzas, a silent sun lam twice, a natural madd, and a madd ʿarid when you stop at the end.',
      },
    },
    {
      verseKey: '1:2',
      note: {
        ar: 'همزة وصل في الكلمة الأخيرة، ومدّ طبيعي، ومدّ عارض للسكون في آخرها.',
        en: 'A connecting hamza in the last word, a natural madd, and a madd ʿarid at the end.',
      },
    },
    {
      verseKey: '1:3',
      note: {
        ar: 'لام شمسية في الكلمتين، وهمزة وصل، ومدّ طبيعي، ومدّ عارض عند الوقف.',
        en: 'A sun lam in both words, a connecting hamza, a natural madd, and a madd ʿarid when you stop.',
      },
    },
    {
      verseKey: '1:4',
      note: {
        ar: 'مدّ طبيعي في الكلمة الأولى، وهمزة وصل ولام شمسية في الكلمة الأخيرة، ثم مدّ عارض عند الوقف.',
        en: 'A natural madd in the first word; a connecting hamza and a sun lam in the last word, then a madd ʿarid when you stop.',
      },
    },
    {
      verseKey: '1:5',
      note: {
        ar: 'لا يُلوَّن فيها إلا المدّ العارض في آخرها، فقِف عليه بالطول الذي اخترته في الآيات قبلها.',
        en: 'Only the madd ʿarid at the end is colored: stop on it with the same length you chose for the earlier ayat.',
      },
    },
    {
      verseKey: '1:6',
      note: {
        ar: 'همزتا وصل، ولام شمسية في الكلمة الثانية، ومدّ طبيعي، ومدّ عارض في آخرها. أما لام الكلمة الأخيرة فقمرية تُنطق.',
        en: 'Two connecting hamzas, a sun lam in the second word, a natural madd, and a madd ʿarid at the end. The lam of the last word is a moon lam, so it is pronounced.',
      },
    },
    {
      verseKey: '1:7',
      note: {
        ar: 'في الكلمة الأخيرة: همزة وصل، ولام شمسية، ومدّ لازم ستّ حركات، ومدّ عارض عند الوقف. وقبلها مدّ طبيعي وهمزتا وصل.',
        en: 'In the last word: a connecting hamza, a sun lam, a necessary madd of six counts, and a madd ʿarid when you stop. Earlier in the ayah: a natural madd and two connecting hamzas.',
      },
    },
  ],
  reviewed: false,
  quiz: [
    {
      kind: 'tap',
      prompt: {
        ar: 'اضغط على اللام الشمسية في هذه الآية.',
        en: 'Tap the sun lam in this ayah.',
      },
      verseKey: '1:6',
      rule: 'laam_shamsiyah',
    },
    {
      kind: 'choice',
      prompt: {
        ar: 'أي آية في الفاتحة فيها مدّ لازم؟',
        en: 'Which ayah of al-Fatiha has a necessary madd?',
      },
      options: [
        { ar: 'الأولى', en: 'The first' },
        { ar: 'الخامسة', en: 'The fifth' },
        { ar: 'السادسة', en: 'The sixth' },
        { ar: 'السابعة', en: 'The seventh' },
      ],
      correctIndex: 3,
      explanation: {
        ar: 'في الكلمة الأخيرة من الآية السابعة حرف مدّ بعده لام مشدَّدة: مدّ لازم ستّ حركات.',
        en: 'In the last word of the seventh ayah a madd letter is followed by a lam with a shaddah: a necessary madd of six counts.',
      },
    },
  ],
}
