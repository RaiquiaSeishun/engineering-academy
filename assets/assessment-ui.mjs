import { grade } from "./assessment-core.mjs";
import { getStorage, newId, readStored, recordAttempt, writeStored } from "./mastery.mjs";

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label) {
  const control = element("button", label);
  control.type = "button";
  return control;
}

let fieldCount = 0;
function labelled(label, control) {
  const wrapper = element("div", undefined, "assessment-field");
  const caption = element("label", label);
  control.id = "assessment-field-" + ++fieldCount;
  caption.htmlFor = control.id;
  wrapper.append(caption, control);
  return wrapper;
}

function select(options, value, placeholder = "Choose…") {
  const control = element("select");
  const empty = element("option", placeholder);
  empty.value = "";
  control.append(empty);
  for (const [key, label] of Object.entries(options)) {
    const option = element("option", label);
    option.value = key;
    control.append(option);
  }
  control.value = value ?? "";
  return control;
}

function numberField(value) {
  const control = element("input");
  control.type = "text";
  control.autocomplete = "off";
  control.spellcheck = false;
  control.value = value ?? "";
  return control;
}

function question(item, initial) {
  const group = element("fieldset", undefined, "assessment-item");
  group.tabIndex = -1;
  group.append(element("legend", item.prompt));
  const inputs = element("div", undefined, "assessment-fields");
  let read;

  if (item.type === "single" || item.type === "multiple") {
    inputs.classList.add("options");
    const choices = Object.entries(item.options).map(([id, label]) => {
      const control = element("input");
      control.type = item.type === "single" ? "radio" : "checkbox";
      control.name = item.id;
      control.value = id;
      control.checked = item.type === "single" ? initial === id : initial?.includes(id) ?? false;
      const wrapper = element("label");
      wrapper.append(control, label);
      inputs.append(wrapper);
      return control;
    });
    read = () => item.type === "single"
      ? choices.find((choice) => choice.checked)?.value ?? ""
      : choices.filter((choice) => choice.checked).map((choice) => choice.value);
  } else if (item.type === "number") {
    inputs.classList.add("assessment-number");
    const value = numberField(initial?.value);
    const units = item.unitChoices ?? Object.keys(item.units);
    const unit = select(Object.fromEntries(units.map((name) => [name, name])),
      initial?.unit ?? (units.length === 1 ? units[0] : ""));
    inputs.append(labelled("Value", value), labelled("Unit", unit));
    read = () => ({ value: value.value, unit: unit.value });
  } else if (item.type === "matrix") {
    inputs.classList.add("assessment-matrix");
    inputs.style.setProperty("--columns", item.answer[0].length);
    const cells = item.answer.flatMap((row, i) => row.map((_, j) => {
      const cell = numberField(initial?.[i * row.length + j]);
      inputs.append(labelled(`Row ${i + 1}, col ${j + 1}`, cell));
      return cell;
    }));
    read = () => cells.map((cell) => cell.value);
  } else {
    const positions = item.answer.map((_, index) => {
      const control = select(item.options, initial?.[index]);
      inputs.append(labelled(`Step ${index + 1}`, control));
      return control;
    });
    read = () => positions.map((control) => control.value);
  }

  group.append(inputs);
  return { group, read };
}

function explanation(item, result, mistakes) {
  const detail = mistakes[result.mistake]?.[1];
  return [result.correct ? "Correct." : result.answered ? "Incorrect." : "Unanswered.", detail, item.solution]
    .filter(Boolean).join(" ");
}

function responseLabel(item, response) {
  if (!response) return "No response";
  if (item.type === "number") return [response.value, response.unit].filter(Boolean).join(" ") || "No response";
  if (item.type === "single") return item.options[response] ?? "No response";
  if (item.type === "matrix") {
    return item.answer.map((row, i) =>
      "[" + row.map((_, j) => response[i * row.length + j] || "blank").join(", ") + "]").join(" ");
  }
  return response.length ? response.map((value) => item.options[value] ?? "blank").join(" · ") : "No response";
}

function report(root, items, responses, topics, mistakes, expired, focus) {
  const resultRows = items.map((item) => ({ item, result: grade(item, responses[item.id]) }));
  const points = resultRows.reduce((sum, { result }) => sum + result.marks, 0);
  const total = items.reduce((sum, item) => sum + item.marks, 0);
  const heading = element("h3", `${expired ? "Time expired" : "Exam submitted"} · ${points}/${total} marks`);
  heading.tabIndex = -1;
  const scores = {};
  const details = element("div", undefined, "assessment-stack");
  for (const { item, result } of resultRows) {
    const topic = scores[item.topic] ??= { earned: 0, available: 0 };
    topic.earned += result.marks;
    topic.available += item.marks;
    const review = element("details");
    review.append(element("summary", `${topics[item.topic].title} · ${result.marks}/${item.marks} marks`),
      element("p", item.prompt), element("p", "Your response · " + responseLabel(item, responses[item.id])),
      element("p", explanation(item, result, mistakes)));
    details.append(review);
  }
  const list = element("ul");
  for (const [id, score] of Object.entries(scores)) {
    const row = element("li", `${score.earned}/${score.available} · `);
    const link = element("a", topics[id].title);
    link.href = topics[id].link;
    row.append(link);
    list.append(row);
  }
  root.replaceChildren(heading, element("p", "Marks by topic. Follow a topic link to revise it."), list,
    element("h4", "Solutions and marking"), details);
  if (focus) heading.focus();
}

export function mountPractice(root, items, { subject, mistakes, onEvidence }) {
  const sitting = newId();
  const cards = items.map((item, index) => {
    const { group, read } = question(item);
    group.firstElementChild.after(element("span", `Question ${index + 1} · ${item.level}`, "assessment-meta"));
    const actions = element("div", undefined, "btn-row");
    const check = button("Check answer");
    const hint = button("Show hint");
    const solution = button("Show solution");
    solution.hidden = true;
    const hintList = element("ol", undefined, "assessment-hints");
    const feedback = element("p", undefined, "feedback");
    feedback.hidden = true;
    feedback.setAttribute("role", "status");
    let hintCount = 0;
    let first = true;

    hint.addEventListener("click", () => {
      const clue = element("li", item.hints[hintCount++]);
      hintList.append(clue);
      clue.tabIndex = -1;
      hint.disabled = hintCount === item.hints.length;
      hint.textContent = hint.disabled ? "All hints shown" : "Show next hint";
      clue.focus();
    });

    solution.addEventListener("click", () => {
      feedback.textContent = item.solution;
      feedback.className = "feedback";
      solution.hidden = true;
      feedback.tabIndex = -1;
      feedback.focus();
    });

    check.addEventListener("click", () => {
      const result = grade(item, read());
      feedback.hidden = false;
      feedback.className = "feedback" + (result.answered ? (result.correct ? " good" : " bad") : "");
      if (result.correct) {
        feedback.textContent = explanation(item, result, mistakes);
      } else if (result.answered) {
        feedback.textContent = "Incorrect. " + (mistakes[result.mistake]?.[1] ?? "Review the givens and try again.");
      } else {
        feedback.textContent = result.message ?? "Choose an answer.";
      }
      solution.hidden = !result.answered || result.correct;
      if (first && result.answered) {
        first = false;
        onEvidence(recordAttempt(evidence(subject, item, result, sitting, hintCount, Date.now())));
      }
    });
    actions.append(check, hint, solution);
    group.append(actions, hintList, feedback);
    return group;
  });
  root.replaceChildren(...cards);
}

function evidence(subject, item, result, sitting, hints, at) {
  return { id: sitting + ":" + item.id, subject, topic: item.topic, level: item.level, correct: result.correct,
    mistake: result.correct ? undefined : result.mistake, hints, at };
}

export function examStore(key, storage = getStorage("sessionStorage")) {
  return { read: () => readStored(storage, key), save: (state) => writeStored(storage, key, state) };
}

export function mountExam(root, items, state, { store, subject, topics, mistakes, onEvidence }) {
  let interval;
  const clock = element("p", undefined, "exam-clock");
  clock.setAttribute("role", "timer");
  const warning = element("p", undefined, "muted");
  const submit = button("Submit exam");
  const confirm = element("div");
  confirm.hidden = true;
  const status = element("p");
  status.setAttribute("role", "status");
  const finish = button("Submit and see results");
  const back = button("Keep working");

  function save() {
    warning.textContent = store.save(state) ? "" : "This tab cannot save the exam. Keep the page open until you submit.";
  }

  function showReport(focus) {
    const saved = items.map((item) => {
      const result = grade(item, state.responses[item.id]);
      return !result.answered || recordAttempt(evidence(subject, item, result, state.id, 0, state.submittedAt));
    });
    onEvidence(saved.every(Boolean));
    report(root, items, state.responses, topics, mistakes, state.expired, focus);
  }

  function submitExam(expired) {
    clearInterval(interval);
    if (state.submittedAt) return;
    state.submittedAt = Date.now();
    state.expired = expired;
    save();
    showReport(!root.closest("[hidden]"));
  }

  function tick() {
    const left = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
    clock.textContent = `Time remaining ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (left === 0) submitExam(true);
  }

  if (state.submittedAt) {
    showReport(false);
    return;
  }

  const cards = items.map((item, index) => {
    const { group, read } = question(item, state.responses[item.id]);
    group.firstElementChild.after(element("span", `Part ${index + 1} · ${item.marks} ${item.marks === 1 ? "mark" : "marks"}`, "assessment-meta"));
    group.addEventListener("input", () => {
      if (Date.now() >= state.deadline) {
        submitExam(true);
        return;
      }
      state.responses[item.id] = read();
      save();
    });
    return group;
  });
  submit.addEventListener("click", () => {
    confirm.hidden = false;
    submit.hidden = true;
    const unanswered = items.filter((item) => !grade(item, state.responses[item.id]).answered).length;
    status.textContent = unanswered ? `${unanswered} of ${items.length} parts are unanswered or incomplete.` : "All parts have a response.";
    finish.focus();
  });
  back.addEventListener("click", () => {
    confirm.hidden = true;
    submit.hidden = false;
    submit.focus();
  });
  finish.addEventListener("click", () => submitExam(Date.now() >= state.deadline));
  const actions = element("div", undefined, "btn-row");
  actions.append(finish, back);
  confirm.append(status, actions);
  root.replaceChildren(clock, warning, ...cards, submit, confirm);
  save();
  interval = setInterval(tick, 250);
  tick();
}
