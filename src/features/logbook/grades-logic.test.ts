import { test } from "node:test";
import assert from "node:assert/strict";
import { annualAverage, cleanSheet, columnsOf, formatMark, generalAverage, parseMark, ranks, subjectAverage } from "./grades-logic.ts";

test("أعمدة المادة حسب المرحلة", () => {
  assert.deepEqual(columnsOf("ar", "primary"), ["ar_oral", "ar_reading", "ar_writing", "ar_exam"]);
  assert.deepEqual(columnsOf("en", "primary"), ["en_cont", "en_exam"]);
  assert.deepEqual(columnsOf("islamic", "primary"), ["islamic"]);
  assert.deepEqual(columnsOf("ar", "middle"), ["ar_cont", "ar_test", "ar_exam"]);
  assert.deepEqual(columnsOf("math", "secondary"), ["math_cont", "math_test", "math_exam"]);
});

test("قراءة العلامة", () => {
  assert.equal(parseMark("7,5", 10), 7.5);
  assert.equal(parseMark(" 10 ", 10), 10);
  assert.equal(parseMark("", 10), null);
  assert.ok(Number.isNaN(parseMark("11", 10)));
  assert.ok(Number.isNaN(parseMark("abc", 10)));
  assert.equal(parseMark("15.25", 20), 15.25);
});

test("المعدلات والترتيب", () => {
  const m = { ar_oral: 8, ar_reading: 7, ar_writing: 6, math_numbers: 9, math_geometry: 7, islamic: 10 };
  assert.equal(subjectAverage(m, "ar", "primary"), 7);
  assert.equal(subjectAverage(m, "math", "primary"), 8);
  assert.equal(subjectAverage(m, "science", "primary"), null);
  assert.equal(generalAverage(m, ["ar", "math", "islamic", "science"], "primary"), 8.33);
  const r = ranks(new Map([["a", 7], ["b", 9], ["c", 7], ["d", null], ["e", 5]]));
  assert.deepEqual([r.get("b"), r.get("a"), r.get("c"), r.get("e"), r.get("d")], [1, 2, 2, 4, undefined]);
  assert.equal(annualAverage([7, null, 8]), 7.5);
});

test("معدل المادة في الابتدائي: (التقويم المستمر + الاختبار) ÷ 2، وبقية المواد علامة الاختبار", () => {
  // العربية: التقويم المستمر متوسط المركّبات (8)، والاختبار 6 ⇐ 7
  assert.equal(subjectAverage({ ar_oral: 8, ar_reading: 9, ar_writing: 7, ar_exam: 6 }, "ar", "primary"), 7);
  assert.equal(subjectAverage({ en_cont: 9, en_exam: 7 }, "en", "primary"), 8);
  assert.equal(subjectAverage({ islamic: 6.5 }, "islamic", "primary"), 6.5);
  // قبل الاختبار: التقويم المستمر وحده؛ علامة الفرنسية القديمة الوحيدة تبقى معدلها
  assert.equal(subjectAverage({ math_numbers: 8, math_geometry: 6 }, "math", "primary"), 7);
  assert.equal(subjectAverage({ fr: 7.5 }, "fr", "primary"), 7.5);
});

test("معدل المادة في المتوسط: ((التقويم + الفرض) ÷ 2 + الاختبار × 2) ÷ 3", () => {
  assert.equal(subjectAverage({ math_cont: 14, math_test: 12, math_exam: 11 }, "math", "middle"), 11.67);
  assert.equal(subjectAverage({ math_cont: 15, math_test: 13 }, "math", "middle"), 14);
  assert.equal(subjectAverage({ math: 13.5 }, "math", "middle"), 13.5);
});

test("معدل المادة في الثانوي: (التقويم + الفرض + الاختبار × 2) ÷ 4", () => {
  assert.equal(subjectAverage({ math_cont: 14, math_test: 12, math_exam: 11 }, "math", "secondary"), 12);
  assert.equal(generalAverage({ ar_cont: 16, ar_test: 14, ar_exam: 12, math: 10 }, ["ar", "math"], "secondary"), 11.75);
});

test("تنظيف الكشف والعرض", () => {
  assert.deepEqual(cleanSheet({ s1: { ar_oral: 8, x: "9", y: 12 } }, 10), { s1: { ar_oral: 8 } });
  assert.equal(formatMark(7.5), "7.5");
  assert.equal(formatMark(8.33), "8.33");
  assert.equal(formatMark(8), "8");
});

test("الفصل الجاري", async () => {
  const { termOf } = await import("./grades-logic.ts");
  assert.deepEqual(["2026-09-25", "2027-01-10", "2027-05-02"].map(termOf), [1, 2, 3]);
});
