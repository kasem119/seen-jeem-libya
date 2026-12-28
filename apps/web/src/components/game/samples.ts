import {
  CATEGORY_IDS,
  type CategorySummary,
  type MatchQuestion,
  type BoardColumn,
  type BoardCell,
} from "@sjl/shared";
import { digits } from "./copy-ar";
// Local puzzle fixtures only. No publication or catalog writes.
const themes = [
  [
    "تاريخ ليبيا",
    "حكايات من الماضي",
    "قلعة",
    "مخطوط",
    "مؤرخ",
    "وثائق",
    "مملكة",
    "قوافل",
  ],
  [
    "جغرافيا ليبيا",
    "من الساحل للصحراء",
    "سبها",
    "طرابلس",
    "درنة",
    "واحات",
    "بنغازي",
    "مصراتة",
  ],
  [
    "كرة القدم",
    "من المدرّج للملعب",
    "هدف",
    "حارس",
    "مرمى",
    "تذاكر",
    "مهاجم",
    "ملاعب",
  ],
  [
    "أمثال ليبية",
    "كلمات من الحوش",
    "حوش",
    "صاحب",
    "صبر",
    "أمثال",
    "جيران",
    "حكايات",
  ],
  [
    "المطبخ الليبي",
    "نكهات اللمة",
    "بازين",
    "مبطن",
    "عصيدة",
    "أطباق",
    "مبكبكة",
    "ملاعق",
  ],
  [
    "فن وذكريات",
    "من الراديو للمسرح",
    "عود",
    "مذياع",
    "مسرح",
    "صور",
    "مسلسل",
    "أفلام",
  ],
  ["ثقافة عامة", "حروف وأرقام", "قلم", "كتاب", "دفتر", "كتب", "مكتبة", "أوراق"],
  [
    "إسلاميات",
    "كلمات من رمضان",
    "صوم",
    "هلال",
    "مسجد",
    "تمرات",
    "تراويح",
    "فوانيس",
  ],
  [
    "علوم وتقنية",
    "مختبر الألغاز",
    "ضوء",
    "هاتف",
    "كوكب",
    "أجهزة",
    "حاسوب",
    "شاشات",
  ],
  [
    "معالم وصور",
    "جولة بين الأقواس",
    "برج",
    "قوس",
    "منارة",
    "أقواس",
    "غدامس",
    "أبراج",
  ],
] as const;
export const catalog: CategorySummary[] = CATEGORY_IDS.map((id, i) => {
  const [nameAr, descriptionAr] = themes[i] ?? themes[0];
  return {
    id,
    nameAr,
    descriptionAr,
    packId: "demo",
    coverMediaUrl: null,
    coverAltAr: null,
    sortOrder: i,
    isActive: true,
    isPlayable: true,
    approvedCounts: { total: 6, tier200: 2, tier400: 2, tier600: 2 },
  };
});
export function puzzle(categoryId: string, k: number): MatchQuestion {
  const i = catalog.findIndex((c) => c.id === categoryId);
  const [, , a, b, c, d, e, f] = themes[i] ?? themes[0];
  const n = i + 4,
    num = (x: number) => digits.format(x);
  const pairs = [
    [`ما آخر حرف في «${a}»؟`, a.slice(-1)],
    [`كم حرفا في «${b}»؟`, num(b.length)],
    [`اقرأ «${c}» من آخر حرف إلى الأول`, [...c].reverse().join("")],
    [
      `في كل مجموعة ${num(n)} من العناصر التالية: ${d}. كم عنصرا في ثلاث مجموعات؟`,
      num(n * 3),
    ],
    [
      `كم حرفا مختلفا في «${e} ${a} ${b}» دون تكرار؟`,
      num(new Set(e + a + b).size),
    ],
    [
      `صورة فيها ${num(n)} صفوف من العناصر التالية: ${f}. في كل صف ${num(n + 2)}، حذفنا ${num(n - 1)} من المجموع. كم بقي؟`,
      num(n * (n + 2) - n + 1),
    ],
    [
      `إذا كانت قيمة كل حرف في «${b}» هي ${num(n)}، فما مجموع قيم الحروف؟`,
      num(n * b.length),
    ],
  ] as const;
  const [promptText, answerText] = pairs[k] ?? pairs[6];
  return {
    categoryId,
    id: categoryId + "-" + k,
    tier: k === 6 ? 400 : k < 2 ? 200 : k < 4 ? 400 : 600,
    type: "open",
    promptText,
    answerText,
    explanation: k === 4 ? [...new Set(e + a + b)].join(" • ") : null,
    language: "ar-MSA",
    mediaUrl: null,
    mediaAltAr: null,
    options: null,
    acceptableAnswers: [],
  };
}
export function buildBoard(ids: readonly string[]): BoardColumn[] {
  return ids.map((categoryId) => {
    const cells: BoardCell[] = [];
    for (let j = 0; j < 6; j += 2) {
      const flip = Math.random() < 0.5;
      for (const slotIndex of [0, 1] as const) {
        const question = puzzle(
          categoryId,
          j + (flip ? 1 - slotIndex : slotIndex),
        );
        cells.push({
          cellId: question.id,
          categoryId,
          tier: question.tier,
          slotIndex,
          question,
          isPlayed: false,
          awardedTo: null,
          awardedPoints: 0,
          usedLifeline: null,
        });
      }
    }
    return {
      categoryId,
      nameAr: catalog.find((c) => c.id === categoryId)?.nameAr ?? categoryId,
      coverMediaUrl: null,
      cells,
    };
  });
}
