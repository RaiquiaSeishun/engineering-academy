const prefix = "ea-v2:evidence:";
const day = 86400000;
const intervals = [1, 3, 7, 14, 30];

export function getStorage(area) {
  try { return globalThis[area]; } catch { return undefined; }
}

export function newId() {
  return globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join("-");
}

export function readStored(storage, key) {
  try { return JSON.parse(storage?.getItem(key) ?? "null"); } catch { return null; }
}

export function writeStored(storage, key, value) {
  try {
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch { return false; }
}

export function recordAttempt(event, storage = getStorage("localStorage")) {
  const key = prefix + event.id;
  if (readStored(storage, key)) return true;
  return writeStored(storage, key, event);
}

export function readAttempts(storage = getStorage("localStorage")) {
  const events = [];
  try {
    for (let index = 0; index < (storage?.length ?? 0); index++) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const attempt = readStored(storage, key);
      if (attempt?.topic && attempt.id && Number.isFinite(attempt.at)) events.push(attempt);
    }
  } catch { /* Storage can be unavailable in some browser settings. */ }
  return events;
}

export function summarize(attempts) {
  const topics = {};
  for (const attempt of [...attempts].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))) {
    const topic = topics[attempt.topic] ??= {
      total: 0, correct: 0, assisted: 0, hints: 0, successes: 0, due: null, mistakes: {}, difficulty: {}
    };
    const level = topic.difficulty[attempt.level] ??= { correct: 0, total: 0 };
    level.total++;
    topic.total++;
    topic.correct += Number(attempt.correct);
    level.correct += Number(attempt.correct);
    topic.assisted += Number(attempt.hints > 0);
    topic.hints += attempt.hints;
    if (!attempt.correct) {
      topic.lastMiss = true;
      topic.due = attempt.at;
      topic.successes = 0;
      if (attempt.mistake) topic.mistakes[attempt.mistake] = (topic.mistakes[attempt.mistake] ?? 0) + 1;
    } else if (!attempt.hints && ["Application", "Exam"].includes(attempt.level) &&
               (topic.successes === 0 || attempt.at >= topic.due)) {
      topic.lastMiss = false;
      topic.successes++;
      topic.due = attempt.at + day * intervals[Math.min(topic.successes - 1, intervals.length - 1)];
    }
  }
  return topics;
}
