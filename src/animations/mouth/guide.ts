import type { ClipGuide } from '../player/clip'

/** How to read the two mouth pictures, for every clip that shows the roof view (Clip.guide). */
export const MOUTH_GUIDE: ClipGuide = {
  title: { ar: 'كيف تقرأ رسوم الفم؟', en: 'How to read the mouth pictures' },
  paragraphs: [
    {
      ar: 'الرسم الجانبي: رأس مقطوع من وسطه ووجهه إلى اليسار، فالشفتان والأسنان على اليسار، والحلق على اليمين. الأجزاء المضيئة هي التي يستعملها الحرف، والحلقة الصغيرة أو الخط يدلّان على موضع التلاقي بالضبط.',
      en: 'Side view: the head is cut down the middle and faces left, so the lips and teeth are on the left and the throat is on the right. The highlighted parts are the ones the letter uses, and the small ring or line marks exactly where they meet.',
    },
    {
      ar: 'رسم سقف الفم: تنظر إليه من أسفل، كأنك تنظر في فم شخص يقابلك وقد رفع رأسه. الأسنان الأمامية في الأعلى والحلق في الأسفل، ويسار المتكلم على يمينك. خلف الأسنان الأمامية اللثة، ثم الحنك الصلب، ثم الحنك اللين.',
      en: "Roof view: you are looking up at the roof of the mouth, as if into the mouth of someone facing you with their head tilted back. The front teeth are at the top and the throat at the bottom, and the speaker's left is on your right. Behind the front teeth come the gum ridge, the hard palate, then the soft palate.",
    },
    {
      ar: 'المساحة الملوّنة هي حيث يلمس اللسان سقف الفم أو الأسنان العليا، والمساحة الأخف لونًا هي الجهة الأخرى الممكنة أيضًا. أما الخط المتقطع مع السهم ففُرجة يمرّ منها الهواء دون تلاقٍ. وهي رسوم مبسّطة للتوضيح.',
      en: 'The colored area is where the tongue touches the roof of the mouth or the upper teeth; a paler area is the other side, which is also possible. A dashed outline with an arrow is a gap the air passes through, with no touch. These are simplified drawings.',
    },
  ],
}
