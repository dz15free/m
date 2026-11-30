/**
 * الإنجليزية (3AP، 4AP، 5AP) من content/curriculum/plans/en.json — منقول من «Annual allotment & Sequence repartition»
 * (منشور للعموم): مقاطع ← قسمان ← حصص بعناوين الجذاذات (rubrics).
 * الأسابيع تقديرية: حصتان في الأسبوع، وكل فصل يبدأ من أول أسبوع فيه.
 *
 *   node scripts/curriculum/build-en.mjs <out-dir>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [outDir] = process.argv.slice(2);
const plan = JSON.parse(readFileSync(new URL("../../content/curriculum/plans/en.json", import.meta.url), "utf8"));
const YEAR = { "3AP": "السنة الثالثة", "4AP": "السنة الرابعة", "5AP": "السنة الخامسة" };
const SESSIONS_PER_WEEK = 2;
/** أسبوع اختبار كل فصل في رزنامة 2026-2027 (6-10 ديسمبر، 7-11 مارس تقريبًا، 23-27 ماي) */
import { officialCalendar } from "../../src/shared/dz/school-calendar.ts";
import { defaultStart, schoolWeekOf } from "../../src/features/planning/logic.ts";
const CAL = officialCalendar("2026-2027");
const EXAM_WEEKS = [1, 2, 3].map((t) => schoolWeekOf(CAL.exams.find((e) => e.term === t && !e.levels).days[0], defaultStart(2026), [0, 1, 2, 3, 4], CAL.holidays));

for (const level of ["3AP", "4AP", "5AP"]) {
  const L = plan[level];
  const lessons = [];
  for (const term of [1, 2, 3]) {
    let slot = 0;
    // أسبوع الاختبار لا تُبرمج فيه حصص: إن طال الفصل تُرحَّل الحصص إلى ما بعده
    // الفصل يبدأ من أول أسابيعه، أو بعد آخر حصص الفصل السابق إن تجاوزته
    const first = Math.max(plan.termStarts[term - 1], Math.max(0, ...lessons.map((l) => l.unit)) + 1);
    const weekOf = () => {
      const w = first + Math.floor(slot / SESSIONS_PER_WEEK);
      return w >= EXAM_WEEKS[term - 1] ? w + 1 : w;
    };
    for (const seq of L.sequences.filter((s) => s.term === term)) {
      seq.sections.forEach((sec, k) => {
        const rubrics = k === seq.sections.length - 1 && L.rubricsLast ? L.rubricsLast : L.rubrics;
        rubrics.forEach((r, i) => {
          lessons.push({
            order: lessons.length + 1,
            segment: seq.n,
            segmentTitle: `Sequence ${seq.n}: ${seq.title}`,
            unitKind: "week",
            unit: weekOf(),
            // المدة كما في توزيع الحصص الرسمي: ساعة في 3PS و4PS، و45 دقيقة في 5PS
            session: `Section ${k + 1} (${sec.title}) — Session ${i + 1}: ${r.join(" & ")} (${level === "5AP" ? 45 : 60} mn)`,
            activity: "English",
            domain: r.join(" & "),
            topic: `${r.join(" & ")} — ${sec.title}`,
            materials: "Pupil's book, flashcards, audio/songs, board",
            objectives: [...sec.objectives, `Lexis: ${sec.lexis}`, `Grammar: ${sec.grammar}`, `Phonics: ${sec.phonics}`],
            body: "",
            pages: [],
            sample: seq.n === 1,
          });
          slot++;
        });
      });
    }
    // بقية أسابيع الفصل حتى أسبوع الاختبار: مراجعة ومعالجة (حصتان أسبوعيًا)، ثم أسبوع الاختبار نفسه —
    // فلا يبقى الدفتر اليومي بلا حصة بعد انتهاء مقاطع الفصل
    const examWeek = EXAM_WEEKS[term - 1];
    const seqN = L.sequences.filter((s) => s.term === term).at(-1).n;
    const extra = (week, i, kind) =>
      lessons.push({
        order: lessons.length + 1,
        segment: seqN,
        segmentTitle: `Sequence ${seqN}: ${L.sequences.find((s) => s.n === seqN).title}`,
        unitKind: "week",
        unit: week,
        session: `${kind === "exam" ? `Term ${term} exam` : "Revision & remediation"} — Session ${i + 1} (${level === "5AP" ? 45 : 60} mn)`,
        activity: "English",
        domain: kind === "exam" ? "Assessment" : "Remediation",
        topic: kind === "exam" ? `Assessment — Term ${term} English exam${i ? " correction and feedback" : ""}` : `Remediation — Revision of term ${term} sequences (${i ? "written" : "oral"} skills)`,
        materials: "Pupil's book, flashcards, worksheets, board",
        objectives: kind === "exam" ? ["Check the level of achievement of the term's competencies."] : ["Consolidate and remediate the term's vocabulary, structures and sounds."],
        body: "",
        pages: [],
        sample: false,
      });
    for (let w = first + Math.ceil(slot / SESSIONS_PER_WEEK); w < examWeek; w++) [0, 1].forEach((i) => extra(w, i, "pause"));
    if (!lessons.some((l) => l.unit === examWeek)) [0, 1].forEach((i) => extra(examWeek, i, "exam"));
  }
  const out = {
    id: `${level}_en`,
    level,
    subject: "en",
    title: `اللغة الإنجليزية — ${YEAR[level]} ابتدائي`,
    source: {
      ar: "التوزيع السنوي وتوزيع حصص المقاطع (Annual allotment & Sequence repartition) — منشور للعموم؛ الأسابيع تقديرية (حصتان أسبوعيًا)",
      fr: "Annual allotment & sequence repartition (partagé publiquement) ; semaines estimées (2 séances/semaine)",
    },
    weekMode: "absolute",
    segments: Object.fromEntries(L.sequences.map((s) => [s.n, `Sequence ${s.n}: ${s.title}`])),
    lessons,
  };
  writeFileSync(join(outDir, `${level}_en.json`), JSON.stringify(out, null, 1));
  console.log(level, lessons.length, "حصة، الأسابيع", [...new Set(lessons.map((l) => l.unit))].join(","));
}
