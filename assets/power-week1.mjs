import { impedanceBase, rebase, referImpedance, threePhase, transmission, waveSample } from "./power-models.mjs";
import { mountSequence, mountWorked } from "./teaching.mjs";

const byId = (id) => document.getElementById(id);
const value = (id) => byId(id).valueAsNumber;
const show = (id, text) => { byId(id).textContent = text; };

const lineLab = byId("transmission-lab");
function renderTransmission() {
  const kv = value("trans-kv"), mw = value("trans-mw"), resistance = value("trans-r");
  show("trans-kv-value", kv);
  show("trans-mw-value", mw);
  show("trans-r-value", resistance);
  const reference = transmission(mw * 1e6, 33000, 0.8, resistance);
  const comparison = transmission(mw * 1e6, kv * 1000, 0.8, resistance);

  function bar(key, amount, baseline, scale, unit) {
    const row = lineLab.querySelector(`[data-bar="${key}"]`);
    row.querySelector("[data-bar-value]").textContent = `${(amount / scale).toFixed(1)} ${unit}`;
    row.querySelector("[data-bar-fill]").style.width = `${100 * amount / baseline}%`;
  }

  bar("i-reference", reference.current, reference.current, 1, "A");
  bar("i-comparison", comparison.current, reference.current, 1, "A");
  bar("loss-reference", reference.loss, reference.loss, 1000, "kW");
  bar("loss-comparison", comparison.loss, reference.loss, 1000, "kW");
  const selectedQuarter = byId("loss-prediction").value === "quarter";
  const answer = selectedQuarter ? "Your doubling prediction was correct." : "Compare your prediction with the doubling result: the copper loss falls to one quarter.";
  const currentPercent = 100 * comparison.current / reference.current;
  const lossPercent = 100 * comparison.loss / reference.loss;
  show("trans-explanation", `${answer} At ${kv} kV, current is ${currentPercent.toFixed(1)}% of the 33 kV reference and copper loss is ${lossPercent.toFixed(1)}%. Total copper loss is three times the single-phase current-squared loss, so the loss ratio is the square of the current ratio.`);
}
mountSequence(lineLab, renderTransmission);
document.querySelectorAll("[data-worked-steps]").forEach(mountWorked);

let noteRevision = 0;
function showPowerEquation(tex) {
  const revision = ++noteRevision;
  const target = byId("p3note");
  const math = window.MathJax;
  const update = () => {
    if (revision !== noteRevision) return;
    math?.typesetClear?.([target]);
    target.textContent = tex;
    if (tex.startsWith("\\[")) return math?.typesetPromise?.([target]);
  };
  // Queue changes with MathJax so removing its nodes never overlaps active typesetting.
  if (math?.startup?.promise) {
    math.startup.promise = math.startup.promise.then(update).catch(console.warn);
  } else {
    update();
  }
}

function updateWave() {
  const volts = value("vline"), amps = value("iline"), factor = value("pf");
  const figure = byId("wave-figure");
  if (!(volts > 0 && amps >= 0 && factor >= 0 && factor <= 1)) {
    ["s3out", "p3out", "q3out"].forEach((id) => show(id, "—"));
    figure.hidden = true;
    showPowerEquation("Enter V > 0, I ≥ 0 and a power factor between 0 and 1.");
    return;
  }

  const leading = byId("phase-direction").value === "lead";
  const { apparent, active, reactive, angle } = threePhase(volts, amps, factor, leading);
  const format = (watts) => (watts === 0 ? 0 : watts / 1000).toFixed(2);
  show("s3out", format(apparent) + " kVA");
  show("p3out", format(active) + " kW");
  show("q3out", format(reactive) + " kVAr");
  showPowerEquation(String.raw`\[\begin{aligned}|S|&=\sqrt{3}\,V_{LL}I_L = ${format(apparent)}\,\mathrm{kVA}\\
P&=|S|\,\mathrm{pf} = ${format(active)}\,\mathrm{kW}\\
Q&=|S|\sin\phi = ${format(reactive)}\,\mathrm{kvar}\end{aligned}\]`);

  const points = Array.from({ length: 161 }, (_, i) => waveSample(i * Math.PI / 80, angle));
  for (const path of figure.querySelectorAll("[data-wave]")) {
    const kind = path.dataset.wave;
    const coords = points.map((point, i) => {
      const y = amps === 0 && kind !== "voltage" ? 0 : point[kind];
      return `${(48 + i * 2.8).toFixed(1)},${(100 - 40 * y).toFixed(2)}`;
    });
    path.setAttribute("d", "M" + coords.join(" L"));
  }
  const degrees = (Math.abs(angle) * 180 / Math.PI).toFixed(1);
  const message = amps === 0 ? "Current is zero, so instantaneous power is zero throughout the cycle."
    : factor === 1 ? "Voltage and current are in phase. Instantaneous power reaches zero but never goes below it."
      : `Current ${leading ? "leads" : "lags"} voltage by ${degrees}°. Instantaneous power goes below zero during part of the cycle, returning energy towards the source.`;
  show("wave-description", message);
  figure.hidden = false;
}

function updateReferral() {
  const from = value("vlv"), to = value("vhv"), reactance = value("xlv"), va = value("sbase") * 1000;
  if (!(from > 0 && to > 0 && reactance > 0 && va > 0)) {
    ["xhvout", "zlvout", "zhvout", "puout"].forEach((id) => show(id, "—"));
    show("txnote", "All four inputs must be positive.");
    return;
  }

  const high = referImpedance(reactance, from, to);
  const lowBase = impedanceBase(from, va), highBase = impedanceBase(to, va);
  show("xhvout", high.toFixed(4) + " Ω");
  show("zlvout", lowBase.toFixed(3) + " Ω");
  show("zhvout", highBase.toFixed(3) + " Ω");
  show("puout", (reactance / lowBase).toFixed(5) + " pu");
  show("txnote", `LV pu = ${(reactance / lowBase).toFixed(6)} and HV pu = ${(high / highBase).toFixed(6)}. Both ohmic quantities scale by ${((to / from) ** 2).toFixed(2)} when referred from LV to HV.`);
}

function updateBase() {
  const pu = value("zold"), oldVA = value("sold"), newVA = value("snew");
  const oldV = value("vold"), newV = value("vnew");
  const valid = Number.isFinite(pu) && [oldVA, newVA, oldV, newV].every((base) => base > 0);
  show("znewout", valid ? rebase(pu, oldVA, newVA, oldV, newV).toFixed(5) + " pu" : "Enter an impedance and positive base values");
}

for (const [id, render] of [["wave-lab", updateWave], ["referral-lab", updateReferral], ["base-lab", updateBase]]) {
  const form = byId(id);
  form.addEventListener("input", render);
  form.addEventListener("reset", () => setTimeout(render, 0));
  form.addEventListener("submit", (event) => event.preventDefault());
  render();
}
