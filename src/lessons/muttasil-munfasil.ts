import type { Lesson } from './types'

export const muttasilMunfasil: Lesson = {
  id: 'muttasil-munfasil',
  order: 6.1,
  unit: 'madd',
  title: { ar: 'المد الواجب المتصل والمد الجائز المنفصل', en: 'Madd wajib muttasil and madd jaiz munfasil' },
  summary: {
    ar: 'إذا جاءت همزة بعد حرف المدّ صار المدّ فرعيًا: واجبًا متصلًا إن كانا في كلمة واحدة، وجائزًا منفصلًا إن فُصِلا بكلمتين.',
    en: 'When a hamza follows a madd letter, the madd becomes secondary: obligatory (wajib) and connected (muttasil) if they are in one word, or permissible (jaiz) and separated (munfasil) if they are split across two words.',
  },
  sections: [
    {
      body: {
        ar: 'رأينا في المدّ الطبيعي أنه يحتاج فقط حرف مدّ من غير همزة أو سكون بعده. فإذا جاءت همزة بعد حرف المدّ مباشرة، طال المدّ عن حركتيه الطبيعيتين، وصار له اسم آخر بحسب مكان الهمزة.',
        en: 'Natural madd needs only a madd letter with no hamza or sukun right after it. When a hamza follows the madd letter directly, the madd stretches beyond its natural two counts, and takes a different name depending on where that hamza falls.',
      },
    },
    {
      heading: { ar: 'المدّ الواجب المتصل', en: 'Madd wajib muttasil' },
      body: {
        ar: 'إذا وقعت الهمزة بعد حرف المدّ في نفس الكلمة، سُمّي المدّ واجبًا متصلًا: واجب لأن كل القراء يمدّونه، ومتصل لأن حرف المدّ والهمزة متصلان في كلمة واحدة لا ينفصلان في الوقف ولا في الوصل. مقداره عند حفص من طريق الشاطبية أربع أو خمس حركات.',
        en: 'When the hamza falls right after the madd letter in the same word, the madd is called wajib (obligatory) muttasil (connected): obligatory because every reciter lengthens it, and connected because the madd letter and the hamza stay joined in one word whether you stop or continue. For Hafs via the Shatibiyyah, it is 4 or 5 counts.',
      },
      animation: 'madd-muttasil',
      examples: [
        {
          verseKey: '110:1',
          note: {
            ar: 'المدّ الملوَّن هنا في {w2}: حرف المدّ والهمزة في نفس الكلمة، فهو مدّ واجب متصل.',
            en: 'The colored madd here is in {w2}: the madd letter and the hamza are in the same word, so this is madd wajib muttasil.',
          },
        },
        {
          verseKey: '85:1',
          note: {
            ar: 'المدّ الملوَّن هنا في {w1}: حرف المدّ والهمزة في كلمة واحدة (بعد لام التعريف)، فهو مدّ واجب متصل.',
            en: 'The colored madd here is in {w1}: the madd letter and the hamza are in one word (after the definite article), so this is madd wajib muttasil.',
          },
        },
      ],
    },
    {
      heading: { ar: 'المدّ الجائز المنفصل', en: 'Madd jaiz munfasil' },
      body: {
        ar: 'إذا وقع حرف المدّ في آخر كلمة، ووقعت الهمزة في أول الكلمة التالية، سُمّي المدّ جائزًا منفصلًا: منفصل لأن حرف المدّ والهمزة في كلمتين، وجائز لأن من القرّاء من يمدّه ومنهم من يقصره، وقد ورد قصره عن حفص أيضًا من بعض طرق أخرى (طيبة النشر). وهذا الدرس يشرح طريق الشاطبية، وفيه يمدّ حفص المنفصل كالمتصل: أربع أو خمس حركات. ومنه نوع له اسم خاصّ: إذا كان حرف المدّ الواو أو الياء الصغيرة بعد هاء الضمير وبدأت الكلمة التالية بهمزة سُمّي صلة كبرى، ويُمدّ كالمنفصل، ويشرحه درس البدل والصلة.',
        en: 'When the madd letter ends a word and a hamzah begins the next word, it is called madd jaiz munfasil: munfasil (separated) because the madd letter and the hamzah are in two words, and jaiz (permitted) because some reciters lengthen it and some shorten it. Hafs too is reported to shorten it, by some other routes (Tayyibat al-Nashr). This lesson teaches the Shatibiyyah route, in which Hafs lengthens the munfasil like the muttasil: four or five counts. One kind of this has its own name: when the madd is the small waw or ya after the pronoun ha and the next word begins with a hamzah, it is called silah kubra (the greater silah). It is lengthened like the munfasil, and the lesson on badal and silah explains it.',
      },
      animation: 'madd-munfasil',
      examples: [
        {
          verseKey: '74:1',
          note: {
            ar: 'المدّ الملوَّن هنا في آخر {w1}، وتليها كلمة تبدأ بهمزة؛ ولا فاصل بينهما في رسم المصحف هنا، لكنهما كلمتان مستقلتان، فهو مدّ جائز منفصل.',
            en: 'The colored madd here ends {w1}, and the next word starts with a hamza; the mushaf script shows no visible gap here, but they are still two separate words, so this is madd jaiz munfasil.',
          },
        },
        {
          verseKey: '97:1',
          note: {
            ar: 'المدّ الملوَّن هنا في نهاية {w1}، والهمزة في بداية {w2}، فهو مدّ جائز منفصل — بخلاف الياء الطبيعية غير الملوّنة هنا في وسط الآية.',
            en: 'The colored madd here is at the end of {w1}, and the hamza starts {w2}, so this is madd jaiz munfasil — unlike the uncolored natural madd letter in the middle of the ayah.',
          },
        },
      ],
    },
    {
      heading: { ar: 'مقدار واحد طوال القراءة', en: 'One length throughout a recitation' },
      body: {
        ar: 'اختر أربع حركات أو خمسًا والتزم ما اخترته طوال القراءة، فلا تمدّ أربعًا في موضع وخمسًا في موضع آخر.',
        en: 'Choose 4 or 5 counts and keep your choice for the whole recitation: never 4 in one place and 5 in another.',
      },
    },
  ],
  focusRules: ['madda_obligatory'],
  examples: [],
  mutoon: {
    tuhfa: [
      {
        from: 42,
        to: 44,
        note: {
          ar: 'تذكر هذه الأبيات أن للمدّ ثلاثة أحكام (الوجوب، والجواز، واللزوم)، ثم تُعرِّف الواجب المتصل والجائز المنفصل بمكان الهمزة من الكلمة.',
          en: 'These lines name the three rulings a madd can have (wajib, jaiz, luzum), then define wajib muttasil and jaiz munfasil by where the hamza falls relative to the word.',
        },
      },
    ],
    jazariyya: [
      {
        from: 69,
        to: 69,
        note: {
          ar: 'يقسم هذا البيت المدّ إلى لازم وواجب وجائز، ويذكر أن الجائز يثبت فيه المدّ والقصر.',
          en: 'This line divides madd into lazim, wajib and jaiz, and says that both lengthening and shortening are established for the jaiz kind.',
        },
      },
      {
        from: 71,
        to: 72,
        note: {
          ar: 'يُعرِّف هذان البيتان الواجب بأن الهمزة بعد حرف المدّ في كلمة واحدة (المتصل)، والجائز بأن الهمزة في كلمة منفصلة (المنفصل)، أو بعروض السكون وقفًا (درس لاحق).',
          en: 'These two lines define wajib as the hamza coming after the madd letter within one word (muttasil), and jaiz as the hamza being in a separate word (munfasil) — or the sukun only arising from a stop (a later lesson).',
        },
      },
    ],
  },
  quiz: [
    {
      kind: 'tap',
      prompt: {
        ar: 'اضغط على حرف المدّ الذي بعده همزة في نفس الكلمة (مدّ واجب متصل).',
        en: 'Tap the madd letter that has a hamza right after it, in the same word (madd wajib muttasil).',
      },
      verseKey: '110:1',
      rule: 'madda_obligatory',
    },
    {
      kind: 'choice',
      prompt: {
        ar: 'ما الفرق بين المدّ الواجب المتصل والمدّ الجائز المنفصل؟',
        en: 'What is the difference between madd wajib muttasil and madd jaiz munfasil?',
      },
      options: [
        { ar: 'طول المدّ فقط', en: 'Only how long the madd is' },
        {
          ar: 'المتصل: حرف المدّ والهمزة في كلمة واحدة. المنفصل: حرف المدّ آخر كلمة والهمزة أول الكلمة التالية',
          en: 'Muttasil: the madd letter and hamza are in one word. Munfasil: the madd letter ends one word and the hamza starts the next',
        },
        { ar: 'المتصل في القرآن، والمنفصل في الشعر فقط', en: 'Muttasil is only in the Quran, munfasil only in poetry' },
        { ar: 'لا فرق بينهما', en: 'There is no difference between them' },
      ],
      correctIndex: 1,
      explanation: {
        ar: 'العبرة بمكان الهمزة من الكلمة: في نفس كلمة حرف المدّ فهو متصل، وفي الكلمة التالية فهو منفصل.',
        en: 'What matters is where the hamza falls: in the same word as the madd letter it is muttasil, in the next word it is munfasil.',
      },
    },
    {
      kind: 'choice',
      prompt: {
        ar: 'كم حركة يُمدّ المتصل والمنفصل عند حفص من طريق الشاطبية؟',
        en: 'How many counts do muttasil and munfasil take for Hafs via the Shatibiyyah?',
      },
      options: [
        { ar: 'حركتان فقط', en: 'Only 2 counts' },
        { ar: 'أربع أو خمس حركات', en: '4 or 5 counts' },
        { ar: 'ست حركات دائمًا', en: 'Always 6 counts' },
        { ar: 'حركة واحدة', en: '1 count' },
      ],
      correctIndex: 1,
      explanation: {
        ar: 'كلاهما يُمدّ أربع أو خمس حركات، بشرط الالتزام بمقدار واحد طوال القراءة.',
        en: 'Both are lengthened 4 or 5 counts, as long as one length is kept the same throughout the recitation.',
      },
    },
    {
      kind: 'choice',
      prompt: {
        ar: 'لماذا سُمّي المدّ المتصل واجبًا؟',
        en: 'Why is madd muttasil called wajib (obligatory)?',
      },
      options: [
        { ar: 'لأن كل القرّاء يمدّونه', en: 'Because every reciter lengthens it' },
        { ar: 'لأنه ست حركات دائمًا', en: 'Because it is always six counts' },
        { ar: 'لأنه لا يكون إلا عند الوقف', en: 'Because it only happens when you stop' },
        { ar: 'لأنه يُكتب بحرف خاص', en: 'Because it is written with a special letter' },
      ],
      correctIndex: 0,
      explanation: {
        ar: 'واجب لأن القرّاء متّفقون على مدّه أكثر من حركتين.',
        en: 'It is obligatory because all the reciters lengthen it beyond two counts.',
      },
    },
  ],
  reviewed: false,
}
