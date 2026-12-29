import { HEAVY_LETTERS } from '../tajweed/derived'
import type { DecisionTree } from './types'

const FATHA_OR_DAMMA = { ar: 'فتحة أو ضمة', en: 'Fatha or damma' }
const WHAT_IS_BEFORE = { ar: 'ما الذي قبلها؟', en: 'What is before it?' }

/** Every case of the ra (src/lessons/ra.ts), as one tree of questions. Labels: see labelParts (tree.ts). */
export const raTree: DecisionTree = {
  terms: {
    istila: {
      name: { ar: 'حروف الاستعلاء', en: 'The istiʿla letters' },
      letters: HEAVY_LETTERS.join(' '),
      lessonId: 'heavy-light',
      words: { ar: ['مستعلٍ', 'مستعليًا'], en: ['istiʿla'] },
    },
    madd: {
      name: { ar: 'حروف المد', en: 'The madd letters' },
      letters: 'ا و ي',
      lessonId: 'natural-madd',
      words: { ar: ['مدّ'], en: ['madd'] },
    },
  },
  root: {
    question: { ar: 'ما حال الراء؟', en: 'What is the state of the ra?' },
    branches: [
      {
        label: { ar: 'عليها حركة', en: 'It has a vowel' },
        heading: { ar: 'الراء عليها حركة', en: 'A ra with a vowel' },
        then: {
          question: { ar: 'ما حركتها؟', en: 'What is its vowel?' },
          branches: [
            { label: FATHA_OR_DAMMA, then: 'tafkheem' },
            { label: { ar: 'كسرة', en: 'Kasra' }, then: 'tarqeeq' },
            { label: { ar: 'ممالة (في [11:41] فقط)', en: 'Imalah (only in [11:41])' }, then: 'tarqeeq' },
          ],
        },
      },
      {
        label: { ar: 'ساكنة وأنت واصل', en: 'It is sakin and you are reading on' },
        heading: { ar: 'الراء ساكنة وأنت واصل', en: 'A sakin ra, reading on' },
        then: {
          question: WHAT_IS_BEFORE,
          branches: [
            { label: FATHA_OR_DAMMA, then: 'tafkheem' },
            {
              label: { ar: 'كسرة', en: 'Kasra' },
              then: {
                question: { ar: 'أي كسرة؟ وما الذي بعدها؟', en: 'Which kasra, and what comes after the ra?' },
                branches: [
                  { label: { ar: 'كسرة همزة وصل', en: 'The kasra of a hamzat wasl' }, then: 'tafkheem' },
                  { label: { ar: 'كسرة في الكلمة السابقة', en: 'A kasra in the word before' }, then: 'tafkheem' },
                  {
                    label: {
                      ar: 'بعدها [مستعلٍ] مفتوح أو مضموم في الكلمة',
                      en: 'An [istiʿla] letter with fatha or damma follows in the same word',
                    },
                    then: 'tafkheem',
                  },
                  {
                    label: {
                      ar: 'بعدها [مستعلٍ] مكسور ([26:63])',
                      en: 'An [istiʿla] letter with kasra follows ([26:63])',
                    },
                    then: 'either',
                  },
                  {
                    label: {
                      ar: 'كسرة أصلية وليس بعدها [مستعلٍ] في الكلمة',
                      en: 'An original kasra, with no [istiʿla] letter after the ra in the word',
                    },
                    then: 'tarqeeq',
                  },
                ],
              },
            },
          ],
        },
      },
      {
        label: { ar: 'ساكنة لأنك وقفت', en: 'It is sakin because you stopped' },
        heading: { ar: 'الراء ساكنة لأنك وقفت', en: 'A ra made sakin by stopping' },
        then: {
          question: WHAT_IS_BEFORE,
          branches: [
            { label: FATHA_OR_DAMMA, then: 'tafkheem' },
            { label: { ar: 'ألف أو واو ([مدّ] أو لين)', en: 'An alif or a waw (as a [madd] or leen letter)' }, then: 'tafkheem' },
            { label: { ar: 'كسرة', en: 'Kasra' }, then: 'tarqeeq' },
            { label: { ar: 'ياء ساكنة ([مدّ] أو لين)', en: 'A ya sakinah (as a [madd] or leen letter)' }, then: 'tarqeeq' },
            {
              label: { ar: 'حرف صحيح ساكن', en: 'A sakin consonant' },
              then: {
                question: { ar: 'وما قبل ذلك الساكن؟', en: 'And what is before that sakin consonant?' },
                branches: [
                  {
                    label: {
                      ar: 'فتحة أو ضمة (ولو كان الساكن [مستعليًا])',
                      en: 'Fatha or damma (even if the sakin consonant is an [istiʿla] letter)',
                    },
                    then: 'tafkheem',
                  },
                  {
                    label: {
                      ar: 'كسرة، والساكن غير [مستعلٍ]',
                      en: 'Kasra, and the sakin consonant is not an [istiʿla] letter',
                    },
                    then: 'tarqeeq',
                  },
                  {
                    label: {
                      ar: 'كسرة، والساكن [مستعلٍ] ([12:99]، [34:12])',
                      en: 'Kasra, and the sakin consonant is an [istiʿla] letter ([12:99], [34:12])',
                    },
                    then: 'either',
                  },
                ],
              },
            },
          ],
        },
      },
    ],
  },
}
