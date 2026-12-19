/* دفتر التنقيط: علامات كل فصل لكل قسم، ومعدل كل مادة كما في كشوف النقاط المعتمدة.
   الابتدائي (على 10): المواد اللغوية (العربية، الفرنسية، الإنجليزية، الأمازيغية) والرياضيات لها تقويم مستمر
   — مركّبات العربية والرياضيات أو علامة واحدة لغيرهما — واختبار، ومعدل المادة = (التقويم المستمر + الاختبار) ÷ 2؛
   بقية المواد معدلها علامة الاختبار وحدها.
   المتوسط (على 20): معدل المادة = ((التقويم المستمر + الفرض) ÷ 2 + الاختبار × 2) ÷ 3.
   الثانوي (على 20): معدل المادة = (التقويم المستمر + الفرض + الاختبار × 2) ÷ 4.
   ما لم تكتمل علامات المادة يُحسب المعدل بما أُدخل منها (بمعاملاته). */

import type { Stage } from "@/shared/dz/education";

export const TERMS = [1, 2, 3] as const;
export type Term = (typeof TERMS)[number];

/** مركّبات التقويم المستمر في كشف نقاط العربية والرياضيات (الابتدائي) */
export const COMPONENTS: Record<string, readonly string[]> = {
  ar: ["oral", "reading", "writing"],
  math: ["numbers", "measures", "data", "geometry"],
};
/** مواد الابتدائي ذات التقويم المستمر بعلامة واحدة (اللغات الأجنبية والأمازيغية) */
const PRIMARY_CONT = new Set(["fr", "en", "tamazight"]);

/** أنواع العلامات: التقويم المستمر، الفرض (المتوسط والثانوي)، الاختبار. */
export const ASSESSMENTS = ["cont", "test", "exam"] as const;
export type Assessment = (typeof ASSESSMENTS)[number];

export const scaleFor = (stage: Stage) => (stage === "primary" ? 10 : 20);

/** هل للمادة تقويم مستمر واختبار في هذه المرحلة؟ (وإلا فعلامة واحدة: الاختبار) */
export const hasContinuous = (subjectId: string, stage: Stage) => stage !== "primary" || !!COMPONENTS[subjectId] || PRIMARY_CONT.has(subjectId);

/** أعمدة الإدخال لمادة: المتوسط والثانوي تقويم وفرض واختبار؛ الابتدائي مركّبات التقويم (أو علامته) ثم الاختبار،
    أو عمود واحد باسم المادة (علامة الاختبار) لبقية المواد. */
export function columnsOf(subjectId: string, stage: Stage): string[] {
  if (stage !== "primary") return ASSESSMENTS.map((a) => `${subjectId}_${a}`);
  const comps = COMPONENTS[subjectId];
  if (comps) return [...comps.map((c) => `${subjectId}_${c}`), `${subjectId}_exam`];
  return PRIMARY_CONT.has(subjectId) ? [`${subjectId}_cont`, `${subjectId}_exam`] : [subjectId];
}

/** نوع العمود («math_exam» ⇐ exam، «fr_cont» ⇐ cont)، وإلا null (مركّبة أو مادة بعلامة واحدة). */
export function assessmentOf(column: string): Assessment | null {
  const a = column.slice(column.lastIndexOf("_") + 1);
  return (ASSESSMENTS as readonly string[]).includes(a) && column.includes("_") ? (a as Assessment) : null;
}

export type StudentMarks = Record<string, number>;
export type MarksSheet = Record<string, StudentMarks>; // studentId → عمود → علامة

export const gradesDocId = (classId: string, term: Term) => `${classId}__t${term}`;

/** يقبل «7,5» و«7.5»؛ يرفض ما خرج عن السلّم. يُرجع null للخانة الفارغة و NaN للخاطئة. */
export function parseMark(raw: string, scale: number): number | null {
  const v = raw.trim().replace(",", ".");
  if (!v) return null;
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(v)) return Number.NaN;
  const n = Number(v);
  return n >= 0 && n <= scale ? n : Number.NaN;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const mean = (xs: number[]) => (xs.length ? round2(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

const isMark = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const markOf = (marks: StudentMarks | undefined, column: string) => (isMark(marks?.[column]) ? marks![column]! : null);

/** متوسط موزون لما أُدخل: [[علامة، معامل]…]؛ null إن لم يُدخل شيء. */
function weighted(parts: [number | null, number][]): number | null {
  let sum = 0;
  let weight = 0;
  for (const [v, w] of parts) {
    if (v !== null) {
      sum += v * w;
      weight += w;
    }
  }
  return weight ? round2(sum / weight) : null;
}

/** علامة التقويم المستمر: متوسط مركّباته في الابتدائي (العربية والرياضيات)، أو علامته. */
export function continuousMark(marks: StudentMarks | undefined, subjectId: string, stage: Stage): number | null {
  if (!marks) return null;
  const comps = stage === "primary" ? COMPONENTS[subjectId] : undefined;
  if (comps) return mean(comps.map((c) => marks[`${subjectId}_${c}`]).filter(isMark));
  return markOf(marks, `${subjectId}_cont`);
}

/** علامة الاختبار (والعلامة الوحيدة للمادة في الابتدائي، أو علامتها القديمة قبل فصل علاماتها). */
export function examMark(marks: StudentMarks | undefined, subjectId: string, stage: Stage): number | null {
  if (!marks) return null;
  if (stage === "primary" && !hasContinuous(subjectId, stage)) return markOf(marks, subjectId);
  return markOf(marks, `${subjectId}_exam`);
}

/** معدل المادة حسب المرحلة (انظر رأس الملف). */
export function subjectAverage(marks: StudentMarks | undefined, subjectId: string, stage: Stage): number | null {
  if (!marks) return null;
  const cont = continuousMark(marks, subjectId, stage);
  const exam = examMark(marks, subjectId, stage);
  // علامة واحدة قديمة للمادة (قبل فصل التقويم المستمر عن الاختبار) تبقى معدلها
  if (stage === "primary") return weighted([[cont, 1], [exam, 1]]) ?? (hasContinuous(subjectId, stage) ? markOf(marks, subjectId) : null);
  const test = markOf(marks, `${subjectId}_test`);
  const avg =
    stage === "middle"
      ? weighted([[weighted([[cont, 1], [test, 1]]), 1], [exam, 2]])
      : weighted([[cont, 1], [test, 1], [exam, 2]]);
  return avg ?? markOf(marks, subjectId);
}

/** المعدل العام: متوسط معدلات المواد المُقوَّمة (المعاملات 1 إلى أن يحدّدها الأستاذ). */
export function generalAverage(marks: StudentMarks | undefined, subjectIds: string[], stage: Stage): number | null {
  return mean(subjectIds.map((s) => subjectAverage(marks, s, stage)).filter((x): x is number => x !== null));
}

/** الترتيب مع التعادل (1، 2، 2، 4). من لا معدل له لا يُرتَّب. */
export function ranks(averages: Map<string, number | null>): Map<string, number> {
  const scored = [...averages].filter((e): e is [string, number] => e[1] !== null).sort((a, b) => b[1] - a[1]);
  const out = new Map<string, number>();
  scored.forEach(([id, avg], i) => {
    const prev = scored[i - 1];
    out.set(id, prev && prev[1] === avg ? out.get(prev[0])! : i + 1);
  });
  return out;
}

/** المعدل السنوي: متوسط معدلات الفصول المتوفرة. */
export const annualAverage = (terms: (number | null)[]) => mean(terms.filter((x): x is number => x !== null));

/** تنظيف ما يُقرأ من القاعدة: أرقام صالحة فقط. */
export function cleanSheet(raw: unknown, scale: number): MarksSheet {
  const out: MarksSheet = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [sid, cols] of Object.entries(raw as Record<string, unknown>)) {
    if (!cols || typeof cols !== "object") continue;
    const m: StudentMarks = {};
    for (const [c, v] of Object.entries(cols as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= scale) m[c] = v;
    }
    out[sid] = m;
  }
  return out;
}

export const formatMark = (n: number | null | undefined) =>
  n === null || n === undefined ? "" : Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, "");

/** الفصل الجاري تقريبًا: سبتمبر–ديسمبر، جانفي–مارس، ثم أفريل وما بعده. */
export function termOf(iso: string): Term {
  const m = Number(iso.slice(5, 7));
  return m >= 9 ? 1 : m <= 3 ? 2 : 3;
}
