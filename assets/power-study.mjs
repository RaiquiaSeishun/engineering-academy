import { makeItems } from "./assessment-core.mjs";
import { examStore, mountExam, mountPractice } from "./assessment-ui.mjs";
import { newId, readAttempts, summarize } from "./mastery.mjs";
import { bank, cumulative, mistakes, mock, topics, weekOne } from "./power-questions.mjs";

const subject = "power-systems";
const examKey = "ea-v2:power-exam:1";
const examMinutes = 25;
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const practice = document.querySelector("[data-power-practice]");
const centre = document.querySelector("[data-power-study]");
const revision = document.querySelector("[data-topic-revision]");
const notice = document.querySelector("[data-evidence-notice]");
let storageIssue = false;

function text(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function link(label, href) {
  const node = text("a", label);
  node.href = href;
  return node;
}

function renderRevision() {
  if (!revision) return;
  const summary = summarize(readAttempts().filter((attempt) => attempt.subject === subject));
  const due = [];
  const list = document.createElement("div");
  const now = Date.now();

  for (const [id, topic] of Object.entries(topics)) {
    const stats = summary[id];
    const card = document.createElement("details");
    card.append(text("summary", topic.title));
    if (stats) {
      const accuracy = Math.round(stats.correct / stats.total * 100);
      let status = "Gathering mastery evidence";
      if (stats.due !== null) {
        if (stats.due <= now) {
          status = stats.lastMiss ? "Review a recent mistake today" :
            stats.successes >= 2 ? "Mastery demonstrated · Spaced review due" : "Spaced review due";
          due.push({ id, due: stats.due, missed: stats.lastMiss });
        } else {
          const date = new Date(stats.due).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
          status = `${stats.successes >= 2 ? "Mastery demonstrated" : "Building mastery"} · Next review ${date}`;
        }
      }
      card.append(text("p", status),
        text("p", `${accuracy}% first-attempt accuracy (${stats.correct}/${stats.total}). ${stats.assisted} assisted submissions and ${stats.hints} hints before first submissions.`),
        text("p", Object.entries(stats.difficulty).map(([level, score]) => `${level} ${score.correct}/${score.total}`).join(" · ")));
      const recurring = Object.entries(stats.mistakes).filter(([, count]) => count > 1)
        .sort((a, b) => b[1] - a[1]);
      if (recurring.length) {
        const issues = document.createElement("ul");
        recurring.forEach(([code, count]) => issues.append(text("li", `${mistakes[code][0]} (${count})`)));
        card.append(text("h3", "Recurring mistakes"), issues);
      }
    } else {
      card.append(text("p", "No first submissions recorded yet."));
    }
    const actions = document.createElement("p");
    actions.append(link("Review lesson", topic.link), " · ", link("Practise this topic", "#practice-" + id));
    card.append(actions);
    list.append(card);
  }

  due.sort((a, b) => Number(b.missed) - Number(a.missed) || a.due - b.due);
  const recommendation = document.createElement("div");
  if (due.length) {
    const choices = document.createElement("ul");
    for (const { id } of due) {
      const row = document.createElement("li");
      row.append(link("Practise " + topics[id].title, "#practice-" + id), " · ", link("Review lesson", topics[id].link));
      choices.append(row);
    }
    recommendation.append(text("h3", "Recommended review"), choices);
  } else {
    recommendation.append(text("p", Object.keys(summary).length
      ? "No spaced reviews are due. Practise an application question to build mastery or try the cumulative quiz."
      : "Start with a practice set. Your first submissions determine the topics to review."));
  }
  const open = [...revision.querySelectorAll("details")].map((detail) => detail.open);
  [...list.children].forEach((detail, index) => { detail.open = open[index] ?? false; });
  revision.replaceChildren(recommendation, list);
}

function onEvidence(saved) {
  storageIssue ||= !saved;
  if (storageIssue) notice.textContent = "This browser could not save some mastery evidence.";
  renderRevision();
}

function loadPractice(root, ids, firstFocus = false) {
  mountPractice(root, makeItems(bank, ids, seed()), { subject, mistakes, onEvidence });
  if (firstFocus) root.querySelector("fieldset").focus();
}

if (practice) {
  loadPractice(practice, weekOne);
  const fresh = document.querySelector("[data-new-practice]");
  fresh.hidden = false;
  fresh.addEventListener("click", () => loadPractice(practice, weekOne, true));
}

if (centre) {
  const root = centre.querySelector("[data-assessment-body]");
  const title = centre.querySelector("[data-assessment-title]");
  const store = examStore(examKey);
  let state = store.read();
  function openExam() {
    if (!state || state.submittedAt) {
      state = { id: newId(), seed: seed(), deadline: Date.now() + examMinutes * 60000, responses: {} };
    }
    title.textContent = "Power Systems mock exam";
    start.textContent = "Resume mock exam";
    review.hidden = true;
    mountExam(root, makeItems(bank, mock, state.seed), state, { store, subject, topics, mistakes, onEvidence: (saved) => {
      start.textContent = "Start new mock exam";
      review.hidden = false;
      onEvidence(saved);
    } });
  }

  // A separate host keeps the exam clock and state active while practice is displayed.
  const practiceHost = centre.querySelector("[data-centre-practice]");
  const practiceTitle = practiceHost.querySelector("h2");
  const practiceBody = practiceHost.querySelector("[data-topic-questions]");
  const examHost = centre.querySelector("[data-centre-exam]");
  function showPractice(ids, label, focus = true) {
    practiceTitle.textContent = label;
    practiceHost.hidden = false;
    examHost.hidden = true;
    loadPractice(practiceBody, ids);
    if (focus) practiceTitle.focus();
  }
  function topicFromHash() {
    const id = location.hash.slice("#practice-".length);
    if (location.hash.startsWith("#practice-") && Object.hasOwn(topics, id)) {
      const ids = Object.keys(bank).filter((key) => bank[key].topic === id);
      showPractice(ids, topics[id].title + " practice");
      practiceHost.scrollIntoView();
      return true;
    }
    return false;
  }

  const start = centre.querySelector("[data-start-exam]");
  const review = centre.querySelector("[data-review-exam]");
  function displayExam() {
    examHost.hidden = false;
    practiceHost.hidden = true;
  }

  // Mount a saved exam just once, so switching views never adds another timer.
  if (state && !state.submittedAt) {
    displayExam();
    openExam();
    topicFromHash();
  } else {
    if (state?.submittedAt) {
      review.hidden = false;
      start.textContent = "Start new mock exam";
    }
    topicFromHash();
  }
  start.addEventListener("click", () => {
    displayExam();
    if (!state || state.submittedAt) openExam();
    if (!state.submittedAt) title.focus();
  });
  review.addEventListener("click", () => {
    displayExam();
    title.textContent = "Power Systems mock exam";
    mountExam(root, makeItems(bank, mock, state.seed), state, { store, subject, topics, mistakes, onEvidence });
    title.focus();
  });
  centre.querySelector("[data-start-practice]").addEventListener("click", () => showPractice(cumulative, "Cumulative quiz · Weeks 1–8"));
  window.addEventListener("hashchange", topicFromHash);
  // Clicking the same topic twice deliberately starts a fresh set even when its hash is unchanged.
  revision.addEventListener("click", (event) => {
    const target = event.target.closest('a[href^="#practice-"]');
    if (target?.hash === location.hash) {
      event.preventDefault();
      topicFromHash();
    }
  });
  renderRevision();
  window.addEventListener("storage", renderRevision);
}
