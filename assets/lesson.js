// Small, dependency-free quiz behaviour shared by lecture pages.
(() => {
  document.querySelectorAll("[data-quiz]").forEach((quiz) => {
    const check = quiz.querySelector("[data-check]");
    const feedback = quiz.querySelector("[data-feedback]");
    if (!check || !feedback) return;
    check.addEventListener("click", () => {
      window.MathJax?.typesetClear?.([feedback]);
      const selected = quiz.querySelector('input[type="radio"]:checked');
      if (!selected) {
        feedback.textContent = "Choose an answer before checking.";
        feedback.className = "feedback";
        return;
      }
      const correct = selected.value === quiz.dataset.answer;
      feedback.textContent = correct ? quiz.dataset.correct : quiz.dataset.explain;
      feedback.className = "feedback " + (correct ? "good" : "bad");
      // If feedback includes TeX, render it after the shared MathJax loader starts.
      const mj = window.MathJax;
      if ((feedback.textContent.includes("\\(") || feedback.textContent.includes("\\[")) && mj?.startup?.promise) {
        mj.startup.promise.then(() => mj.typesetPromise([feedback])).catch(console.warn);
      }
    });
  });
})();