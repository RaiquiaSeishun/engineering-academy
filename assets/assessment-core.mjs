const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export function readNumber(raw) {
  const text = String(raw ?? "").trim().replace(/^−/, "-");
  if (!decimal.test(text)) return NaN;
  const value = Number(text);
  return Number.isFinite(value) ? value : NaN;
}

function within(value, expected, tolerance) {
  const limit = Math.max(tolerance?.absolute ?? 0, Math.abs(expected) * (tolerance?.relative ?? 0));
  const rounding = 4 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(expected));
  return Number.isFinite(value) && Math.abs(value - expected) <= limit + rounding;
}

export function randomSource(seed) {
  let state = seed >>> 0;
  return (min, max) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return min + Math.floor((state / 2 ** 32) * (max - min + 1));
  };
}

export function makeItems(bank, ids, seed) {
  const integer = randomSource(seed);
  return ids.map((id) => {
    const item = bank[id];
    return item.generate ? { ...item, ...item.generate(integer), id } : { ...item, id };
  });
}

export function grade(item, response) {
  const finish = (correct, mistake) => ({ answered: true, correct, marks: correct ? item.marks : 0, mistake });
  const missing = { answered: false, correct: false, marks: 0 };
  if (item.type === "single") {
    if (!response) return missing;
    return finish(response === item.answer, item.distractors?.[response]);
  }

  if (item.type === "multiple" || item.type === "order") {
    if (!response?.length || response.some((value) => !value)) return missing;
    if (item.type === "order" && (response.length !== item.answer.length || new Set(response).size !== response.length)) {
      return { ...missing, message: "Use each option once to complete the sequence." };
    }
    const correct = response.length === item.answer.length && item.answer.every((value, index) =>
      item.type === "order" ? response[index] === value : response.includes(value));
    const diagnosis = response.find((choice) => item.distractors?.[choice]);
    return finish(correct, item.distractors?.[diagnosis] ?? (correct ? undefined : item.mistake));
  }

  if (item.type === "number") {
    const value = readNumber(response?.value);
    if (!Number.isFinite(value)) return { ...missing, message: "Enter a valid number, for example 2.5 or 2.5e-3." };
    if (!response.unit) return { ...missing, message: "Choose the unit for your answer." };
    if (!Object.hasOwn(item.units, response.unit)) return finish(false, "unit");
    const canonical = value * item.units[response.unit];
    if (within(canonical, item.answer, item.tolerance)) return finish(true);
    const diagnostic = item.numericMistakes?.find(({ value: target }) => within(canonical, target, item.tolerance));
    const referenceUnit = Object.keys(item.units)[0];
    const scaleError = response.unit !== referenceUnit &&
      within(value * item.units[referenceUnit], item.answer, item.tolerance);
    return finish(false, diagnostic?.code ?? (scaleError ? "unit" : item.mistake));
  }

  if (item.type === "matrix") {
    const cells = (response ?? []).map(readNumber);
    const keys = item.answer.flat();
    if (cells.length !== keys.length || cells.some((cell) => !Number.isFinite(cell))) {
      return { ...missing, message: "Enter a valid number in every matrix cell." };
    }
    const correct = keys.every((value, index) => within(cells[index], value, item.tolerance));
    const diagnostic = item.matrixMistakes?.find(({ values }) =>
      values.flat().every((value, index) => within(cells[index], value, item.tolerance)));
    return finish(correct, correct ? undefined : diagnostic?.code ?? item.mistake);
  }

  throw Error("Unknown item type: " + item.type);
}
