import { impedanceBase, rebase, referImpedance, threePhase, transmission } from "./power-models.mjs";

export const topics = {
  transmission: { title: "Transmission losses", link: "lecture-01.html#system" },
  complex: { title: "Complex power and power factor", link: "lecture-01.html#complex" },
  balanced: { title: "Balanced three-phase quantities", link: "lecture-01.html#three-phase" },
  bases: { title: "Per-unit and base changes", link: "lecture-01.html#per-unit" },
  transformer: { title: "Transformer referral", link: "lecture-01.html#transformer" },
  ybus: { title: "Network matrix", link: "lecture-02.html#ybus" },
  newton: { title: "Newton–Raphson", link: "lecture-03.html#idea" },
  decoupled: { title: "Fast-decoupled power flow", link: "lecture-04.html#fast" },
  swing: { title: "The swing equation", link: "lecture-05.html#derive" },
  stiffness: { title: "Synchronous-machine stability", link: "lecture-06.html#small" },
  area: { title: "Equal-area criterion", link: "lecture-07.html#derive" },
  recurrence: { title: "Swing-curve iteration", link: "lecture-08.html#derive" }
};

export const mistakes = {
  linear: ["Applying a linear scaling rule", "Current scales inversely with voltage. Resistive loss scales with the square of current."],
  load: ["Changing the fixed load", "Keep delivered active power and power factor fixed. The line model then determines current."],
  sign: ["Reversing the reactive-power sign", "Under the load convention, lagging current gives positive Q and leading current gives negative Q."],
  power: ["Confusing the power components", "Apparent power is the magnitude. Project onto the horizontal axis for active power and the signed vertical axis for reactive power."],
  phase: ["Mixing line and phase quantities", "Decide first whether each value is measured across two lines or across a single phase. Use the corresponding expression for three-phase total power."],
  puMeaning: ["Misreading a per-unit ratio", "The denominator is the selected base. A ratio of 0.90 means 90% of that value and a decrease of 10%."],
  base: ["Reversing or skipping a base conversion", "Recover the impedance in ohms on the same side first, then divide by the newly chosen base impedance."],
  square: ["Forgetting the squared turns ratio", "When viewed from the high-voltage side, voltage scales up and current scales down by the same ratio, so their quotient scales by the square."],
  referral: ["Treating referred ohms as per-unit", "Refer the impedance and its voltage base consistently. Both the ohmic impedance and the base impedance scale by the squared ratio."],
  unit: ["Incorrect unit or prefix", "Check the dimension and convert the numerical value when changing the unit prefix."],
  diagonal: ["Using the off-diagonal sign on the diagonal", "The diagonal sums incident admittances. Off-diagonal terms are the negatives of branch admittances."],
  newton: ["Reversing the Newton correction", "The correction is the target-minus-current mismatch divided by the local slope, then added to the current estimate."],
  blocks: ["Dropping the strong coupling blocks", "Keep the active-power/angle and reactive-power/magnitude sensitivities in the decoupled approximation."],
  decoupledStep: ["Using the wrong voltage correction", "Normalise the reactive mismatch by the present voltage, then multiply by the negative inverse of B″."],
  balance: ["Reversing the accelerating power", "Under the generator convention, mechanical power drives the rotor and electrical power opposes it."],
  slope: ["Confusing slope with power level", "Synchronising stiffness measures the change in electrical power per radian of angle."],
  area: ["Confusing power with accumulated energy", "Bounds and the area between curves matter. Instantaneous values cannot determine the first-swing energy balance."],
  update: ["Skipping the accumulated angle increment", "Add the new acceleration term to the previous increment before updating the angle."]
};

const numericUnits = {
  amps: { A: 1, kA: 1000 },
  power: { kW: 1000, W: 1, MW: 1e6 },
  va: { kVA: 1000, VA: 1, MVA: 1e6 },
  reactive: { kvar: 1000, var: 1, Mvar: 1e6 },
  ohms: { "Ω": 1, mΩ: 0.001 },
  pu: { pu: 1, "%": 0.01 }
};
const wrongPower = ["kW", "kVA", "kvar"];
const tolerance = (absolute) => ({ absolute });

export const bank = {
  meaning: {
    topic: "bases", level: "Recall", type: "single", marks: 1,
    prompt: "What does a voltage of 0.90 pu represent?",
    options: { ratio: "90% of the chosen voltage base", volts: "90 V on every bus", drop: "90% below the chosen voltage base" },
    answer: "ratio", distractors: { volts: "puMeaning", drop: "puMeaning" },
    hints: ["Per-unit is a ratio of quantities with the same dimensions.", "Multiply 0.90 by the base to recover the voltage."],
    solution: "Actual voltage equals 0.90 × base voltage, so it is 10% below base."
  },
  losses: {
    topic: "transmission", level: "Concept", type: "multiple", marks: 2,
    prompt: "A balanced line delivers fixed active power at a fixed power factor. Its line voltage doubles and resistance stays constant. Select every statement that follows.",
    options: { half: "Line current halves.", quarter: "Copper loss falls to one quarter.", double: "Delivered active power doubles.", halfLoss: "Copper loss halves." },
    answer: ["half", "quarter"], distractors: { double: "load", halfLoss: "linear" }, mistake: "linear",
    hints: ["Use the fixed-power relation to predict current first.", "Then apply the squared current relation for loss."],
    solution: "At fixed P and power factor, doubling voltage gives I/2. Each phase then dissipates (I/2)²R, so the three-phase loss is one quarter."
  },
  sign: {
    topic: "complex", level: "Concept", type: "single", marks: 1,
    prompt: "A capacitive load draws leading current. Under the load convention, what sign is its reactive power?",
    options: { positive: "Positive", negative: "Negative", zero: "Zero" }, answer: "negative",
    distractors: { positive: "sign", zero: "power" },
    hints: ["Take the voltage as the angle reference.", "Subtract the current angle from the voltage angle."],
    solution: "The current angle is positive relative to voltage. The angle of VI* is negative, so its imaginary part Q is negative."
  },
  star: {
    topic: "balanced", level: "Concept", type: "single", marks: 1,
    prompt: "In a balanced star load with a neutral reference, how do line voltage and line current compare with phase values?",
    options: { star: "VLL is √3 times the phase voltage; line current equals phase current.",
      delta: "VLL equals phase voltage; line current is √3 times the phase current.", same: "Both are equal." },
    answer: "star", distractors: { delta: "phase", same: "phase" },
    hints: ["Follow the wire from a line into its connected winding.", "Line voltage is the vector difference between two phase voltages."],
    solution: "Each line carries its winding current. Subtracting equal-magnitude phasors 120° apart gives √3 times a phase voltage."
  },
  order: {
    topic: "bases", level: "Concept", type: "order", marks: 2,
    prompt: "Starting with the old base, order the steps for expressing a given per-unit impedance on a new base at the same bus.",
    options: { divide: "Divide the actual impedance by the new base impedance.",
      actual: "Recover the actual impedance using the old base.", new: "Compute the new base impedance." },
    answer: ["actual", "new", "divide"], mistake: "base",
    hints: ["What physical quantity must survive the change of reference?", "Multiply by the old impedance base before dividing by the new one."],
    solution: "Recover ohms from the old reference, compute the new ohmic reference, then divide. Both bases describe the same physical impedance."
  },
  apparent: {
    topic: "balanced", level: "Application", type: "number", marks: 2,
    units: numericUnits.va, unitChoices: [...Object.keys(numericUnits.va), "kW"], tolerance: tolerance(5.001), mistake: "phase",
    hints: ["The data are line-to-line voltage and line current.", "Multiply √3 by the given voltage and current before converting VA to kVA."],
    generate(integer) {
      const v = integer(38, 48) * 10, i = integer(12, 30);
      const { apparent } = threePhase(v, i, 1);
      return { prompt: `A balanced load draws ${i} A line current at ${v} V line-to-line. Find the apparent power to 0.01 kVA (or equivalent).`,
        answer: apparent, numericMistakes: [{ value: v * i, code: "phase" }],
        solution: `Use line quantities: apparent power = √3 × ${v} × ${i} VA = ${(apparent / 1000).toFixed(2)} kVA. The product of volts and amps has units VA.` };
    }
  },
  reactive: {
    topic: "complex", level: "Application", type: "number", marks: 2,
    units: numericUnits.reactive, unitChoices: [...Object.keys(numericUnits.reactive), ...wrongPower.slice(0, 2)],
    tolerance: tolerance(5.001), mistake: "power",
    hints: ["Determine whether the sign is positive or negative before calculating.",
      "Find apparent power from line quantities and multiply by the signed sine of the phase difference."],
    generate(integer) {
      const v = integer(38, 45) * 10, i = integer(15, 25), pf = integer(7, 9) / 10;
      const { apparent, reactive, active } = threePhase(v, i, pf, true);
      return { prompt: `A balanced ${v} V line-to-line load draws ${i} A at ${pf} leading power factor. Find signed Q to 0.01 kvar (or equivalent).`,
        answer: reactive, numericMistakes: [{ value: -reactive, code: "sign" }, { value: active, code: "power" }],
        solution: `Apparent power = ${(apparent / 1000).toFixed(2)} kVA. Leading current makes Q negative, so use −|S|√(1 − ${pf}²) = ${(reactive / 1000).toFixed(2)} kvar. Its magnitude is below apparent power.` };
    }
  },
  referral: {
    topic: "transformer", level: "Application", type: "number", marks: 2, units: numericUnits.ohms,
    unitChoices: ["Ω", "mΩ", "pu"], tolerance: tolerance(0.005001), mistake: "referral",
    hints: ["Write the voltage ratio measured from the low side to the high side.", "Multiply by its square because voltage and current transform inversely."],
    generate(integer) {
      const from = integer(2, 4) * 100, ratio = integer(2, 6), x = integer(4, 18) / 100;
      const high = from * ratio, answer = referImpedance(x, from, high);
      return { prompt: `A ${from}/${high} V ideal transformer has ${x} Ω of leakage reactance referred to its low side. Find the high-side equivalent in Ω to two decimals (or equivalent).`,
        answer, numericMistakes: [{ value: x * ratio, code: "square" }, { value: x, code: "referral" }],
        solution: `The voltage ratio is ${ratio}. The equivalent reactance is ${x} × ${ratio}² = ${answer.toFixed(2)} Ω. A step-up ratio gives a larger referred value.` };
    }
  },
  lossApplication: {
    topic: "transmission", level: "Exam", type: "number", marks: 3,
    units: numericUnits.power, unitChoices: [...Object.keys(numericUnits.power), ...wrongPower.slice(1)],
    tolerance: tolerance(50.001), mistake: "load",
    hints: ["Use the active power to solve for line current.", "Apply I²R per phase, then add the losses in all three phases."],
    generate(integer) {
      const mw = integer(12, 18), kv = integer(3, 6) * 10, resistance = integer(2, 5);
      const { current, loss } = transmission(mw * 1e6, kv * 1000, 0.8, resistance);
      return { prompt: `A balanced line delivers ${mw} MW at ${kv} kV line-to-line and 0.8 lagging power factor. Each phase has ${resistance} Ω of series resistance. Find total copper loss to 0.1 kW (or equivalent).`,
        answer: loss, numericMistakes: [{ value: loss / 3, code: "phase" }, { value: loss * 0.8 ** 2, code: "power" }],
        solution: `Line current = P/(√3 VLL × 0.8) = ${current.toFixed(2)} A. Total loss = 3 × I² × ${resistance} = ${(loss / 1000).toFixed(1)} kW. Because A²Ω is W, divide by 1000 to express the loss in kW.` };
    }
  },
  baseChange: {
    topic: "bases", level: "Exam", type: "number", marks: 3,
    units: numericUnits.pu, unitChoices: ["pu", "%", "Ω"], tolerance: tolerance(0.00005001), mistake: "base",
    hints: ["Find the physical impedance on the old base first.", "With kV and MVA, the square of voltage divided by power gives ohms directly."],
    generate(integer) {
      const z = integer(8, 18) / 100, old = integer(2, 4) * 10, next = old * 2, v = integer(10, 15);
      const newV = v + 2, actual = z * impedanceBase(v, old);
      const answer = rebase(z, old, next, v, newV);
      return { prompt: `At one bus, an impedance is ${z} pu on ${old} MVA, ${v} kV. Express it on ${next} MVA, ${newV} kV to four decimal places in pu (or equivalent).`,
        answer, numericMistakes: [{ value: z * next / old, code: "base" }],
        solution: `Reconstruct the original ohms: ${z} × ${v}²/${old} = ${actual.toFixed(4)} Ω. Divide by ${newV}²/${next} Ω to obtain ${answer.toFixed(4)} pu. Multiplying back by the new base returns the original ohms.` };
    }
  },
  network: {
    topic: "ybus", level: "Application", type: "matrix", marks: 3, tolerance: tolerance(0.005001),
    mistake: "diagonal",
    hints: ["Start with self-admittance at each bus.", "The negative of the branch admittance appears at both off-diagonal positions."],
    generate(integer) {
      const b = integer(2, 8), shunt = integer(1, 3);
      return {
        prompt: `Two buses have a single branch of admittance −j${b} pu and bus 1 has a shunt of −j${shunt} pu. Enter the coefficient of j in each entry of the 2 × 2 Ybus matrix in bus order.`,
        answer: [[-b - shunt, b], [b, -b]], matrixMistakes: [{ values: [[b + shunt, -b], [-b, b]], code: "diagonal" }],
        solution: `The diagonal sums the incident branch and any shunt. Off-diagonal entries negate the branch. In bus order the rows of coefficients are [${-b - shunt}, ${b}] and [${b}, ${-b}]. Symmetry follows from the reciprocal branch.`
      };
    }
  },
  newton: {
    topic: "newton", level: "Application", type: "number", marks: 2, units: { pu: 1 }, tolerance: tolerance(0.00005),
    mistake: "newton", hints: ["Solve for the voltage correction using the local slope.", "Add the correction to the present estimate."],
    generate(integer) {
      const slope = integer(15, 30) / 10, change = -integer(3, 8) / 100, mismatch = (slope * change).toFixed(3);
      return { prompt: `A Newton step adjusts a voltage estimate of 1.00 pu. The target-minus-calculated mismatch is ${mismatch.replace("-", "−")} pu and the derivative of calculated power is ${slope} pu/pu. Find the new voltage.`,
        answer: 1 + change, solution: `A correction of ${mismatch}/${slope} = ${change} pu closes the first-order mismatch. Add it to the previous voltage to get ${(1 + change).toFixed(2)} pu.` };
    }
  },
  decoupled: {
    topic: "decoupled", level: "Concept", type: "single", marks: 1,
    prompt: "Which two response blocks does fast-decoupled power flow retain as the dominant sensitivities?",
    options: { blocks: "Active power with angle, and reactive power with voltage magnitude",
      other: "Active power with voltage magnitude, and reactive power with angle", both: "Only the terms involving voltage magnitude" },
    answer: "blocks", distractors: { other: "blocks", both: "blocks" },
    hints: ["Think of a predominantly inductive line near nominal voltage.", "A small angle difference primarily drives active power."],
    solution: "The approximation keeps the active-power/angle and reactive-power/magnitude sensitivities. The neglected cross-couplings can matter in resistive or heavily stressed networks."
  },
  decoupledStep: {
    topic: "decoupled", level: "Application", type: "number", marks: 2, units: numericUnits.pu,
    tolerance: tolerance(0.00005001), mistake: "decoupledStep",
    hints: ["Use the scalar reactive-power step from Week 4.", "Divide the mismatch by the voltage magnitude and apply −1/B″."],
    generate(integer) {
      const b = -integer(4, 9), q = -integer(3, 6) / 10, voltage = integer(95, 105) / 100;
      const answer = -(q / voltage) / b;
      return { prompt: `In the Week 4 convention, a fast-decoupled voltage step uses B″ = ${String(b).replace("-", "−")} pu, ΔQ = ${String(q).replace("-", "−")} pu and a present voltage magnitude of ${voltage} pu. Find the signed voltage correction to four decimal places in pu.`,
        answer, numericMistakes: [{ value: -answer, code: "decoupledStep" }],
        solution: `Divide the reactive mismatch by the present voltage, then apply the negative inverse of B″. The correction is −(${q}/${voltage})/(${b}) = ${answer.toFixed(4)} pu. Negative reactive mismatch lowers the voltage estimate in this case.` };
    }
  },
  swing: {
    topic: "swing", level: "Application", type: "number", marks: 2, units: numericUnits.pu, tolerance: tolerance(0.0005),
    mistake: "balance", hints: ["Mechanical input drives the rotor.", "Take driving power minus opposing electrical power."],
    generate(integer) {
      const mechanical = integer(80, 98) / 100, electrical = integer(10, 40) / 100;
      const answer = mechanical - electrical;
      return { prompt: `Immediately after a fault, a generator has ${mechanical} pu mechanical input and ${electrical} pu electrical output. Find signed accelerating power.`,
        answer, numericMistakes: [{ value: -answer, code: "balance" }],
        solution: `Accelerating power is ${mechanical} − ${electrical} = ${answer.toFixed(2)} pu. Its positive sign implies acceleration relative to synchronous speed.` };
    }
  },
  stiffness: {
    topic: "stiffness", level: "Application", type: "number", marks: 2, units: { "pu/rad": 1 }, tolerance: tolerance(0.00050001),
    mistake: "slope", hints: ["Stiffness is the slope of the power–angle curve.", "Differentiate with respect to the angle in radians."],
    generate(integer) {
      const peak = integer(14, 25) / 10, angle = integer(3, 7) * 10;
      const answer = peak * Math.cos(angle * Math.PI / 180);
      return { prompt: `Electrical power follows P = ${peak} sin δ pu. Find synchronising stiffness in pu/rad at δ = ${angle}° to three decimal places.`,
        answer, solution: `The derivative is ${peak} cos δ with δ measured in radians. At ${angle}° it evaluates to ${answer.toFixed(3)} pu/rad, so a small forward angle perturbation increases electrical output.` };
    }
  },
  area: {
    topic: "area", level: "Application", type: "number", marks: 2, units: { "pu·rad": 1 },
    tolerance: tolerance(0.0005), mistake: "area",
    hints: ["Compare available deceleration with accumulated acceleration.", "A positive margin means energy can be absorbed before reaching the unstable equilibrium."],
    generate(integer) {
      const added = integer(26, 30) / 100, available = integer(33, 40) / 100, answer = available - added;
      return { prompt: `A fault adds ${added} pu·rad of accelerating area. The available decelerating area up to the unstable equilibrium is ${available} pu·rad. Give the signed first-swing margin.`,
        answer, solution: `Margin = ${available} − ${added} = +${answer.toFixed(2)} pu·rad. This model has enough decelerating area for a first-swing turn.` };
    }
  },
  recurrence: {
    topic: "recurrence", level: "Application", type: "number", marks: 2, units: { "°": 1 },
    tolerance: tolerance(0.0005), mistake: "update",
    hints: ["Update the increment before updating the angle.", "The rotor can still advance while slowing down."],
    generate(integer) {
      const angle = integer(30, 55), previous = integer(30, 45) / 10, accel = integer(10, 20) / 10;
      const increment = previous - accel, answer = angle + increment;
      return { prompt: `In a swing-curve step, the rotor angle is ${angle}°, the previous increment was ${previous}° and the new acceleration term contributes −${accel}° to the increment. Find the next angle.`,
        answer, solution: `The new increment is ${previous}° − ${accel}° = ${increment.toFixed(1)}°. Add it to ${angle}° to get ${answer.toFixed(1)}°. The increment remains positive.` };
    }
  },
  ybusRule: {
    topic: "ybus", level: "Concept", type: "single", marks: 1,
    prompt: "A direct branch between buses 2 and 3 is opened. Which Ybus change is correct?",
    options: { direct: "Y23 and Y32 become zero, and the branch admittance is removed from Y22 and Y33.", offdiag: "Only Y23 and Y32 change; the diagonal entries remain unchanged.", path: "Y23 and Y32 remain nonzero because buses 2 and 3 still connect through bus 1." },
    answer: "direct", distractors: { offdiag: "diagonal", path: "diagonal" }, mistake: "diagonal",
    hints: ["Separate a direct branch from an indirect path through another bus.", "The diagonal sums incident admittances; an off-diagonal entry represents one direct connection."],
    solution: "An off-diagonal Ybus entry is the negative of the direct branch admittance. Opening that branch makes both symmetric off-diagonal entries zero and removes its admittance from the two endpoint diagonals."
  },
  newtonRefresh: {
    topic: "newton", level: "Concept", type: "single", marks: 1,
    prompt: "After a Newton–Raphson correction changes the voltage state, what is required before the next correction?",
    options: { recalculate: "Recalculate the power mismatches and the Jacobian at the updated state.", reuse: "Reuse the old Jacobian and the old mismatch.", freeze: "Update the mismatch but keep the Jacobian fixed for every iteration." },
    answer: "recalculate", distractors: { reuse: "newton", freeze: "newton" }, mistake: "newton",
    hints: ["The Jacobian is a local sensitivity evaluated at a particular state.", "The next state is a new linearisation point."],
    solution: "Full Newton–Raphson recalculates both the nonlinear power mismatches and every Jacobian entry at the updated voltage angles and magnitudes."
  },
  swingDirection: {
    topic: "swing", level: "Concept", type: "single", marks: 1,
    prompt: "In the generator convention, what does negative accelerating power mean?",
    options: { decel: "Rotor speed deviation is driven downward; the rotor angle itself remains continuous.", jump: "The rotor angle instantly jumps backwards at the switching instant.", reverse: "The rotor immediately rotates backwards in absolute speed." },
    answer: "decel", distractors: { jump: "balance", reverse: "balance" }, mistake: "balance",
    hints: ["Accelerating power is the difference between mechanical input and electrical output.", "A negative acceleration changes speed; it does not create an instantaneous angle jump."],
    solution: "Negative accelerating power gives negative relative angular acceleration. It reduces the rotor's speed deviation; the absolute rotor speed can still be close to synchronous speed and the angle remains continuous."
  },
  stiffnessEquilibrium: {
    topic: "stiffness", level: "Concept", type: "single", marks: 1,
    prompt: "For Pe = Pmax sin δ with Pm below Pmax, which equilibrium has positive synchronising stiffness?",
    options: { lower: "The lower-angle equilibrium, where the power-angle curve has positive slope.", upper: "The upper-angle equilibrium, where the power-angle curve has negative slope.", both: "Both equilibria have positive slope." },
    answer: "lower", distractors: { upper: "slope", both: "slope" }, mistake: "slope",
    hints: ["Synchronising stiffness is dPe/dδ at the operating point.", "Differentiate the sine curve and compare the cosine sign below and above 90°."],
    solution: "Ps = Pmax cos δ. The lower equilibrium lies below 90° and has positive stiffness; the upper equilibrium lies above 90° and has negative stiffness in the classical model."
  },
  areaEnergy: {
    topic: "area", level: "Concept", type: "single", marks: 1,
    prompt: "What physical balance is expressed by equal accelerating and decelerating areas at the first turning point?",
    options: { energy: "The kinetic energy gained during acceleration is removed during deceleration.", power: "Mechanical and electrical power are equal at every instant.", angle: "The rotor returns to its initial angle at the first turning point." },
    answer: "energy", distractors: { power: "area", angle: "area" }, mistake: "area",
    hints: ["The swing equation can be multiplied by rotor speed and integrated over angle.", "The signed area is proportional to the change in rotor kinetic energy."],
    solution: "The accelerating area adds kinetic energy to the rotor and the decelerating area removes it. Equality is an energy statement, not an assertion that the powers are equal at every instant."
  },
  recurrenceIndex: {
    topic: "recurrence", level: "Concept", type: "single", marks: 1,
    prompt: "When calculating the next swing-curve increment, which angle is used to evaluate accelerating power?",
    options: { previous: "The already known angle at the beginning of the interval, δn−1.", next: "The unknown next angle, δn.", initial: "The initial angle, δ0, for every interval." },
    answer: "previous", distractors: { next: "update", initial: "update" }, mistake: "update",
    hints: ["The recurrence is explicit: it uses information already known at the start of the interval.", "Evaluate Pa,n−1 from δn−1 before updating Δδn and δn."],
    solution: "The step-by-step method evaluates accelerating power at the beginning of the interval using the known previous angle. It then updates the increment and finally the new angle."
  }
};

export const weekOne = ["meaning", "losses", "sign", "star", "order", "apparent", "reactive", "referral", "lossApplication", "baseChange"];
export const cumulative = ["losses", "apparent", "reactive", "referral", "baseChange", "ybusRule", "network", "newtonRefresh", "newton", "decoupled", "decoupledStep", "swingDirection", "swing", "stiffnessEquilibrium", "stiffness", "areaEnergy", "area", "recurrenceIndex", "recurrence"];
export const mock = ["lossApplication", "apparent", "reactive", "baseChange", "referral", "network", "newton", "decoupledStep", "swing", "stiffness", "area", "recurrence"];
