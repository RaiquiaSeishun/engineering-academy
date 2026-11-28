export function mountSequence(root, onStage) {
  const steps = [...root.querySelectorAll("[data-stage]")];
  const next = root.querySelector("[data-next]");
  const reset = root.querySelector("[data-reset]");
  const previous = root.querySelector("[data-previous]");
  const prediction = root.querySelector("[data-prediction]");
  const indicator = root.querySelector("[data-stage-status]");
  let stage = 0;

  function render(focus) {
    steps.forEach((step, index) => { step.hidden = index !== stage; });
    const current = steps[stage];
    indicator.textContent = `Step ${stage + 1} of ${steps.length}`;
    next.textContent = current.dataset.nextLabel || "Next step";
    next.hidden = stage === steps.length - 1;
    next.disabled = stage === 0 && prediction && !prediction.value;
    onStage(stage);
    if (focus) current.querySelector("h4").focus();
  }

  root.addEventListener("input", () => render(false));
  root.addEventListener("submit", (event) => event.preventDefault());
  previous?.addEventListener("click", () => {
    stage--;
    render(true);
  });
  next.addEventListener("click", () => {
    stage++;
    render(true);
  });
  root.addEventListener("reset", () => {
    stage = 0;
    // The native reset restores values after the reset event.
    setTimeout(() => render(true), 0);
  });
  next.hidden = false;
  reset.hidden = false;
  render(false);
}

export function mountWorked(root) {
  const steps = [...root.querySelectorAll("[data-worked-step]")];
  const next = root.querySelector("[data-reveal-step]");
  const reset = root.querySelector("[data-reset-steps]");
  let count = 0;

  function render() {
    steps.forEach((step, index) => { step.hidden = index >= count; });
    next.textContent = count === steps.length ? "All steps shown" : `Reveal step ${count + 1} of ${steps.length}`;
    next.disabled = count === steps.length;
    reset.hidden = count === 0;
  }

  next.hidden = false;
  next.addEventListener("click", () => {
    count++;
    render();
    steps[count - 1].focus();
  });
  reset.addEventListener("click", () => {
    count = 0;
    render();
    next.focus();
  });
  render();
}
