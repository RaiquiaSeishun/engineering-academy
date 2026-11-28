export function threePhase(volts, amps, factor, leading = false) {
  const apparent = Math.sqrt(3) * volts * amps;
  return {
    apparent,
    active: apparent * factor,
    reactive: (leading ? -1 : 1) * apparent * Math.sqrt(Math.max(0, 1 - factor ** 2)),
    angle: (leading ? -1 : 1) * Math.acos(factor)
  };
}

export function transmission(watts, volts, factor, resistance) {
  const current = watts / (Math.sqrt(3) * volts * factor);
  return { current, loss: 3 * current ** 2 * resistance };
}

export function impedanceBase(volts, va) {
  return volts ** 2 / va;
}

export function referImpedance(ohms, fromVoltage, toVoltage) {
  return ohms * (toVoltage / fromVoltage) ** 2;
}

export function rebase(pu, oldVA, newVA, oldVoltage, newVoltage) {
  const actual = pu * impedanceBase(oldVoltage, oldVA);
  return actual / impedanceBase(newVoltage, newVA);
}

export function waveSample(angle, phaseAngle) {
  const voltage = Math.cos(angle);
  const current = Math.cos(angle - phaseAngle);
  return { voltage, current, power: 2 * voltage * current };
}
