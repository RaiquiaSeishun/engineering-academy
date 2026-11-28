import { mountSequence, mountWorked } from "./teaching.mjs";
import { makeItems } from "./assessment-core.mjs";
import { mountPractice } from "./assessment-ui.mjs";
import { bank, mistakes } from "./power-questions.mjs";

const levelOrder = { Recall: 0, Concept: 1, Application: 2, Exam: 3 };
const seed = () => {
  try { return crypto.getRandomValues(new Uint32Array(1))[0]; }
  catch { return Date.now() >>> 0; }
};

document.querySelectorAll("[data-guided-sequence]").forEach((root) => mountSequence(root, () => {}));
document.querySelectorAll("[data-worked-steps]").forEach(mountWorked);
document.querySelectorAll("[data-power-practice]").forEach((root) => {
  const selected = new Set((root.dataset.topics ?? "").split(/\s+/).filter(Boolean));
  const ids = Object.keys(bank)
    .filter((id) => selected.has(bank[id].topic))
    .sort((a, b) => levelOrder[bank[a].level] - levelOrder[bank[b].level]);
  const items = makeItems(bank, ids, seed());
  const notice = root.parentElement?.querySelector("[data-evidence-notice]");
  if (!items.length) {
    root.textContent = "No practice questions are available for this topic yet.";
    return;
  }
  mountPractice(root, items, {
    subject: "power-systems",
    mistakes,
    onEvidence(saved) {
      if (notice) notice.textContent = saved
        ? "Your first submitted response has been saved for topic review in this browser."
        : "This browser could not save the topic evidence. Your feedback is still available here.";
    }
  });
});
