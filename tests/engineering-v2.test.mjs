import assert from "node:assert/strict";
import test from "node:test";
import { grade, makeItems, readNumber } from "../assets/assessment-core.mjs";
import { recordAttempt, readAttempts, summarize } from "../assets/mastery.mjs";
import { impedanceBase, rebase, referImpedance, threePhase, transmission, waveSample } from "../assets/power-models.mjs";
import { bank, cumulative, mistakes, mock, topics, weekOne } from "../assets/power-questions.mjs";

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
}

test("balanced AC power, limiting cases and integrated waveform agree", () => {
  const expected = threePhase(415, 18, 0.8);
  close(expected.apparent, 12938.419532539512);
  close(expected.active, 10350.73562603161);
  close(expected.reactive, 7763.051719523707);
  close(threePhase(415, 18, 0.8, true).reactive, -expected.reactive);
  close(Math.hypot(expected.active, expected.reactive), expected.apparent);
  close(threePhase(415, 18, 1).reactive, 0);
  close(threePhase(415, 18, 0).active, 0);
  close(threePhase(415, 0, 0.8).apparent, 0);
  for (const factor of [0, 0.4, 0.8, 1]) {
    for (const leading of [false, true]) {
      const { angle } = threePhase(415, 18, factor, leading);
      const powers = Array.from({ length: 360 }, (_, i) => waveSample(i * Math.PI / 180, angle).power);
      close(powers.reduce((sum, p) => sum + p, 0) / powers.length, factor);
      assert.equal(powers.some((power) => power < -1e-9), factor < 1);
    }
  }
});

test("transmission scales with inverse voltage squared and total balanced I²R", () => {
  const results = [33, 66, 132].map((kv) => transmission(15e6, kv * 1000, 0.8, 4));
  close(results[0].current, 328.03992567592375);
  close(results[0].loss / 1000, 1291.3223140495868);
  close(results[1].current / results[0].current, 0.5);
  close(results[2].loss / results[0].loss, 1 / 16);
  close(transmission(15e6, 33000, 0.8, 0).loss, 0);
  close(transmission(30e6, 33000, 0.8, 2).loss / results[0].loss, 2);
});

test("referral, phase-base equivalence and reciprocal base changes", () => {
  const lowZ = impedanceBase(110, 2500);
  const highZ = impedanceBase(440, 2500);
  close(lowZ, 4.84);
  close(highZ, 77.44);
  close(referImpedance(0.06, 110, 440), 0.96);
  close(referImpedance(0.96, 440, 110), 0.06);
  close(0.06 / lowZ, 0.96 / highZ);
  close(impedanceBase(11000 / Math.sqrt(3), 50e6 / 3), impedanceBase(11000, 50e6));
  close(rebase(0.12, 50, 100, 11, 11), 0.24);
  close(rebase(rebase(0.12, 50, 100, 11, 13), 100, 50, 13, 11), 0.12);
  close(rebase(-0.12, 50, 50, 11, 11), -0.12);
});

test("all generated numerical and matrix keys match independent prompt calculations", () => {
  const ids = Object.keys(bank).filter((id) => bank[id].generate);
  for (let index = 0; index < 100; index++) {
    const seed = Math.imul(index + 1, 2654435761) >>> 0;
    const items = makeItems(bank, ids, seed);
    assert.deepEqual(items, makeItems(bank, ids, seed));
    for (const item of items) {
      const n = [...item.prompt.matchAll(/−?\d+(?:\.\d+)?/g)].map(([number]) => Number(number.replace("−", "-")));
      switch (item.id) {
        case "apparent": close(item.answer, Math.hypot(n[0] * n[1], Math.SQRT2 * n[0] * n[1])); break;
        case "reactive": close(item.answer, -n[0] * n[1] * Math.sqrt(3 * (1 - n[2] ** 2))); break;
        case "referral": close(item.answer, (n[2] * n[1] / n[0]) * n[1] / n[0]); break;
        case "lossApplication": close(item.answer, (n[0] * 1000 / (n[1] * n[2])) ** 2 * n[3]); break;
        case "baseChange": close(item.answer, n[0] * (n[3] / n[1]) / (n[4] / n[2]) ** 2); break;
        case "network": assert.deepEqual(item.answer, [[-n[0] - n[2], n[0]], [n[0], -n[0]]]); break;
        case "newton": close((item.answer - n[0]) * n[2], n[1]); break;
        case "decoupledStep": close(-item.answer * n[1] * n[3], n[2]); break;
        case "swing": close(item.answer + n[1], n[0]); break;
        case "stiffness": {
          const angle = n[1] * Math.PI / 180, delta = 1e-5;
          const slope = n[0] * (Math.sin(angle + delta) - Math.sin(angle - delta)) / (2 * delta);
          close(item.answer, slope);
          break;
        }
        case "area": close(item.answer + n[0], n[1]); break;
        case "recurrence": close(item.answer - n[0], n[1] + n[2]); break;
        default: assert.fail(`Missing independent check for ${item.id}`);
      }
      if (item.type === "number") {
        const [unit, factor] = Object.entries(item.units)[0];
        const rounded = String(Math.round(item.answer / item.tolerance.absolute / 2) * item.tolerance.absolute * 2 / factor);
        assert.equal(grade(item, { value: rounded, unit }).marks, item.marks);
      }
    }
  }
});

test("choice sets, ordered steps, unit dimensions, tolerance and matrices", () => {
  for (const invalid of ["", "2+3", "0x10", "NaN", "Infinity", "1e1000", "2,5"]) assert.ok(Number.isNaN(readNumber(invalid)));
  assert.equal(readNumber(" −.25e2 "), -25);
  assert.equal(grade(bank.meaning, "").answered, false);
  assert.equal(grade(bank.meaning, "volts").mistake, "puMeaning");
  assert.equal(grade(bank.losses, ["quarter", "half"]).correct, true);
  assert.equal(grade(bank.losses, ["half", "double"]).mistake, "load");
  assert.equal(grade(bank.losses, ["half", "half"]).correct, false);
  assert.equal(grade(bank.order, ["actual", "new", "divide"]).marks, 2);
  assert.equal(grade(bank.order, ["divide", "new", "actual"]).mistake, "base");
  assert.equal(grade(bank.order, ["actual", "new", "new"]).answered, false);
  const numeric = { type: "number", answer: 25000, marks: 2, units: { kVA: 1000, VA: 1 }, tolerance: { relative: 0.001 } };
  assert.equal(grade(numeric, { value: 25.025, unit: "kVA" }).correct, true);
  assert.equal(grade(numeric, { value: 25.026, unit: "kVA" }).correct, false);
  assert.equal(grade(numeric, { value: 25000, unit: "VA" }).correct, true);
  assert.equal(grade(numeric, { value: 25, unit: "VA" }).mistake, "unit");
  assert.equal(grade(numeric, { value: 25, unit: "kW" }).mistake, "unit");
  assert.equal(grade(numeric, { value: 25 }).answered, false);
  const [matrix] = makeItems(bank, ["network"], 1234);
  assert.equal(grade(matrix, matrix.answer.flat()).marks, 3);
  assert.equal(grade(matrix, matrix.answer.flat().map((value) => -value)).mistake, "diagonal");
  assert.equal(grade(matrix, matrix.answer.flat().slice(1)).answered, false);
});

test("topics have evidence-bearing questions and exam marks match the study centre", () => {
  for (const ids of [weekOne, cumulative, mock]) {
    assert.equal(ids.length, new Set(ids).size);
    for (const item of makeItems(bank, ids, 100)) {
      assert.ok(topics[item.topic]);
      assert.ok(item.hints.length >= 2);
      for (const code of [item.mistake, ...Object.values(item.distractors ?? {})].filter(Boolean)) assert.ok(mistakes[code]);
    }
  }
  for (const topic of ["ybus", "newton", "swing", "stiffness", "area", "recurrence"]) {
    assert.ok(Object.values(bank).some((item) => item.topic === topic && item.level === "Concept"),
      `Missing concept-level retrieval for ${topic}`);
  }
  assert.deepEqual(new Set(cumulative.map((id) => bank[id].topic)), new Set(Object.keys(topics)));
  assert.deepEqual(new Set(mock.map((id) => bank[id].topic)), new Set(Object.keys(topics)));
  for (const topic of Object.keys(topics)) assert.ok(Object.values(bank).some((item) =>
    item.topic === topic && ["Application", "Exam"].includes(item.level)));
  assert.equal(mock.length, 12);
  assert.equal(mock.reduce((marks, id) => marks + bank[id].marks, 0), 27);
});

test("mastery uses spaced unaided successes and records recurring mistakes", () => {
  const day = 86400000;
  const event = (at, overrides = {}) => ({ topic: "complex", id: String(at), at,
    level: "Application", correct: true, hints: 0, ...overrides });
  const attempts = [
    event(100, { level: "Recall" }), event(200, { hints: 2 }), event(300),
    event(400), event(day + 300), event(4 * day + 300), event(4 * day + 500, { correct: false, mistake: "sign" }),
    event(4 * day + 600, { correct: false, mistake: "sign" })
  ];
  const stages = [2, 4, 5, 6, 8].map((end) => summarize(attempts.slice(0, end).reverse()).complex);
  assert.deepEqual(stages.map((topic) => topic.successes), [0, 1, 2, 3, 0]);
  assert.deepEqual(stages.map((topic) => topic.due), [null, day + 300, 4 * day + 300, 11 * day + 300, 4 * day + 600]);
  assert.equal(stages[4].mistakes.sign, 2);
  assert.equal(stages[4].hints, 2);
  assert.deepEqual(stages[4].difficulty.Application, { total: 7, correct: 5 });
});

test("evidence persistence is idempotent and ignores legacy keys", () => {
  const values = new Map([["ea-complete:kie4004-week-01", "1"], ["ea-theme", "dark"]]);
  const storage = {
    getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value),
    key: (index) => [...values.keys()][index], get length() { return values.size; }
  };
  const event = { id: "sitting:meaning", topic: "bases", at: 1 };
  assert.equal(recordAttempt(event, storage), true);
  assert.equal(recordAttempt({ ...event, at: 2 }, storage), true);
  assert.deepEqual(readAttempts(storage), [event]);
  assert.equal(values.get("ea-complete:kie4004-week-01"), "1");
  assert.equal(values.get("ea-theme"), "dark");
  assert.equal(recordAttempt(event, { setItem() { throw Error("quota"); } }), false);
});
