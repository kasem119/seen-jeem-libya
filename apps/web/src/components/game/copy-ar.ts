export const ar = {
  loading: "لحظة، نجهّزوا الفئات…",
  fallback: "ما قدرناش نجهّزوا ست فئات من الخادم. تقدر تعاود أو تلعب محلي.",
  retry: "عاود المحاولة",
  useDemo: "وضع العرض التجريبي (أسئلة محلية)",
  engineError: "ما تمّتش الخطوة. راجع حالة الدور وعاود.",
  localTie: "نفدت أسئلة الحسم، بنكمّلوا بلغز محلي.",
  start: "يلا نبدوا",
  resume: "كمّل المباراة",
  setup: "جهّزوا فرقكم",
  teams: { A: "الفريق الأول", B: "الفريق الثاني" },
  settings: "الإعدادات",
  starter: "القرعة • يبدأ",
  flip: "عاود القرعة",
  save: "حفظ",
  cancel: "إلغاء",
  confirm: "تأكيد",
  undo: "تراجع عن آخر نتيجة",
  end: "إنهاء المباراة",
  mute: "كتم الصوت",
  sound: "الصوت",
  answerSeconds: "وقت الإجابة بالثواني",
  stealSeconds: "وقت السرقة بالثواني",
  stealEnabled: "فرصة السرقة",
  sfxEnabled: "المؤثرات الصوتية",
  reducedMotion: "تقليل الحركة",
  draft: "اختاروا الفئات",
  turn: "الدور على",
  demo: "جولة تجريبية • ألغاز كلمات وحساب",
  questions: "أسئلة",
  correct: "صح عليك!",
  wrong: "هاردلك",
  double: "دبّلها",
  callFriend: "اتصل بصاحبك",
  twoAnswers: "جاوب إجابتين",
  attempts: "محاولات",
  show: "اعرض السؤال",
  steal: "فرصة السرقة",
  reveal: "اكشف الإجابة",
  skip: "تخطّى واكشف الإجابة",
  award: "من جاوب صح؟",
  none: "ولا أحد",
  rules: "قوانين اللعبة",
  closeRules: "إغلاق",
  how: "طريقة اللعب",
  howText:
    "اختاروا 6 فئات، في كل فئة 6 أسئلة بقيمة 200 أو 400 أو 600 نقطة. كل فريق يختار سؤال في دوره، وبعدها يتبدّل الدور مهما كانت النتيجة.",
  timing: "المؤقت وفرصة السرقة",
  aids: "وسائل المساعدة",
  limits:
    "لكل فريق 3 وسائل، كل وحدة مرة في المباراة، ووسيلة واحدة بس لكل سؤال.",
  doubleRule:
    "قبل كشف السؤال، تضاعف نقاط فريقك. لو الخصم سرق الإجابة ياخذ النقاط الأساسية بس.",
  twoRule: "تقدروا تعطوا إجابتين لنفس السؤال.",
  finishRule: "التراجع وكسر التعادل",
  finishText:
    "لو الحكم غلط، يقدر يتراجع عن آخر نتيجة. لو انتهت المباراة بالتعادل، يطلع سؤال حسم تلقائي، وأول فريق يجاوب صح يفوز.",
  flow: (answer: number, steal: number, enabled: boolean) =>
    "مدة الإجابة " +
    digits.format(answer) +
    " ثانية. " +
    (enabled
      ? "لو غلطتوا أو انتهى الوقت، تنتقل فرصة السرقة للخصم (" +
        digits.format(steal) +
        " ثانية)."
      : "فرصة السرقة مقفلة في هالمباراة."),
  bonus: (extra: number, total: number) =>
    "استعينوا بصديق وخذوا " +
    digits.format(extra) +
    " ثانية زيادة، يعني " +
    digits.format(total) +
    " ثانية بالمجموع.",
  owner: "صاحب السؤال:",
  stealing: "⚡ فرصة السرقة الآن:",
  seconds: "ثانية",
  role: "دور",
  doubleHint: "اختياري قبل كشف السؤال فقط — مرة واحدة في المباراة",
  spent: "مُستخدمة",
  activated: "مفعّلة",
  host: "السؤال لصاحب الدور",
  choose: "اختر نتيجة السؤال:",
  win: "✅ إجابة صحيحة",
  stolen: "⚡ سرق الإجابة",
  boost: "مدبّلة",
  base: "النقاط الأساسية فقط",
  tie: "كسر التعادل",
  winner: "مبروك الفوز",
  again: "شن رايك تعاودوا؟",
  pause: "إيقاف مؤقت",
  go: "استمرار",
  new: "مباراة جديدة",
  used: "مستعملة",
  ready: "متاحة",
  points: "نقطة",
  replace: "نبدوا من جديد ونستبدل المباراة المحفوظة؟",
  colors: {
    turquoise: "فيروزي",
    amber: "عنبري",
    cobalt: "أزرق",
    emerald: "زمردي",
    coral: "مرجاني",
    violet: "بنفسجي",
  },
};
export const colors = {
  turquoise: "#2ec4b6",
  amber: "#f59e0b",
  cobalt: "#89bcff",
  emerald: "#79e4aa",
  coral: "#ff9990",
  violet: "#cbadff",
};
export const digits = new Intl.NumberFormat("ar-LY", {
  numberingSystem: "latn",
  useGrouping: false,
});
