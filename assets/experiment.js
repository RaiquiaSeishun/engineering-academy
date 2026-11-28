// Shared Predict → Test → Explain interaction for guided Engineering Academy labs.
(() => {
  document.querySelectorAll("[data-guided-experiment]").forEach((lab) => {
    const check = lab.querySelector("[data-predict-check]");
    const feedback = lab.querySelector("[data-predict-feedback]");
    if (!check || !feedback) return;

    check.addEventListener("click", () => {
      const selected = lab.querySelector('input[type="radio"]:checked');
      if (!selected) {
        feedback.textContent = "Choose a prediction before checking.";
        feedback.className = "feedback";
        return;
      }

      window.MathJax?.typesetClear?.([feedback]);
      const correct = selected.value === lab.dataset.answer;
      feedback.textContent = correct ? lab.dataset.correct : lab.dataset.explain;
      feedback.className = "feedback " + (correct ? "good" : "bad");
      const mj = window.MathJax;
      if ((feedback.textContent.includes("\\(") || feedback.textContent.includes("\\[")) && mj?.startup?.promise) {
        mj.startup.promise.then(() => mj.typesetPromise([feedback])).catch(console.warn);
      }
    });
  });
})();
