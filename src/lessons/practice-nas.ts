import { PRACTICE_SECTIONS } from './practice-fatiha'
import type { Lesson } from './types'

export const practiceNas: Lesson = {
  id: 'practice-nas',
  order: 9.2,
  unit: 'practice',
  quizOnItsSurahs: true,
  title: { ar: 'تطبيق: سورة الناس', en: 'Practice: an-Nas' },
  summary: {
    ar: 'غنّة ومدّ عارض في آخر كل آية.',
    en: 'A ghunnah and a madd ʿarid at the end of every ayah.',
  },
  sections: [
    {
      body: {
        ar: 'تنتهي آيات سورة الناس كلها بصوت واحد: نون مشدّدة تُغنّ بمقدار حركتين، ثم مدّ عارض للسكون عند الوقف. اجعل الغنّة بطول واحد في كل الآيات.',
        en: 'Every ayah of an-Nas ends with the same sound: a doubled noon held with a ghunnah for two counts, then a madd ʿarid lis-sukun when you stop. Give the ghunnah the same length in every ayah.',
      },
    },
    ...PRACTICE_SECTIONS,
  ],
  // Every rule the API tags in these six ayat (practice.test.ts checks it against quran.json).
  focusRules: ['madda_permissible', 'madda_normal', 'ghunnah', 'ikhafa', 'ham_wasl', 'laam_shamsiyah'],
  examples: [
    {
      verseKey: '114:1',
      note: {
        ar: 'في {last}: همزة وصل، ولام شمسية، ونون مشدّدة بغنّة، ومدّ عارض عند الوقف.',
        en: 'In {last}: a connecting hamza, a sun lam, a doubled noon with ghunnah, and a madd ʿarid when you stop.',
      },
    },
    {
      verseKey: '114:2',
      note: {
        ar: 'الأحكام نفسها في {last}؛ سمِّ كل لون قبل أن تنظر إلى المفتاح.',
        en: 'The same rules in {last}: name each color before you look at the key.',
      },
    },
    {
      verseKey: '114:3',
      note: {
        ar: 'مدّ طبيعي في {w1}، ثم الأحكام نفسها في {last}.',
        en: 'A natural madd in {w1}, then the same rules in {last}.',
      },
    },
    {
      verseKey: '114:4',
      note: {
        ar: 'إخفاء النون قبل الشين، وهمزتا وصل، ونون مشدّدة بغنّة، ومدّ عارض عند الوقف. واللام في {w3} و{w4} قمرية تُنطق، فلا تُلوَّن.',
        en: 'Ikhfa of the noon before sheen, two connecting hamzas, a doubled noon with ghunnah, and a madd ʿarid when you stop. The lam in {w3} and {w4} is a moon lam: it is pronounced, so it stays uncolored.',
      },
    },
    {
      verseKey: '114:5',
      note: {
        ar: 'لا يُلوَّن إلا {last}: همزة وصل، ولام شمسية، ونون مشدّدة بغنّة، ومدّ عارض.',
        en: 'Only {last} is colored: a connecting hamza, a sun lam, a doubled noon with ghunnah, and a madd ʿarid.',
      },
    },
    {
      verseKey: '114:6',
      note: {
        ar: 'همزة وصل ونون مشدّدة بغنّة في {w2}، ولامها قمرية تُنطق، ثم الأحكام نفسها في {last}.',
        en: 'A connecting hamza and a doubled noon with ghunnah in {w2}, whose lam is a moon lam and is pronounced; then the same rules in {last}.',
      },
    },
  ],
  reviewed: false,
  quiz: [
    {
      kind: 'tap',
      prompt: {
        ar: 'اضغط على الحرف الذي فيه غنّة في هذه الآية.',
        en: 'Tap the letter in this ayah that has a ghunnah.',
      },
      verseKey: '114:1',
      rule: 'ghunnah',
    },
    {
      kind: 'choice',
      prompt: {
        ar: 'اللام في {last@114:1} في سورة الناس: ما نوعها؟',
        en: 'What kind of lam is in {last@114:1}, in an-Nas?',
      },
      options: [
        { ar: 'شمسية', en: 'A sun lam' },
        { ar: 'قمرية', en: 'A moon lam' },
      ],
      correctIndex: 0,
      explanation: {
        ar: 'لا تُنطق اللام، وتُشدَّد النون التي بعدها.',
        en: 'The lam is not pronounced, and the noon after it is doubled.',
      },
    },
  ],
}
