export type AMCCondition = 'I' | 'II' | 'III';
export type StormProfile = 'alternating_block' | 'uniform';

export interface SimulationInput {
  watershedAreaKm2: number;      // Catchment area A (km²)
  cnII: number;                  // Composite Curve Number for AMC II (30–98)
  amc: AMCCondition;             // Antecedent Moisture Condition (I=Dry, II=Normal, III=Wet)
  lambdaIa: number;              // Initial abstraction ratio (0.20 standard, 0.05 urban)
  totalRainfallMm: number;       // Total design storm depth P (mm)
  stormDurationHr: number;       // Storm duration D (hours)
  timeOfConcentrationHr: number; // Tc (hours)
  baseflowM3s: number;           // Constant baseflow (m³/s)
  stormProfile: StormProfile;    // Hyetograph distribution
  rationalC: number;             // Rational Method runoff coefficient C (0.05–0.98)
  timeStepHr?: number;           // Simulation time step Δt (hours, default 0.25 hr)
}

export interface HydrographPoint {
  timeHr: number;
  incrementalRainMm: number;
  cumulativeRainMm: number;
  incrementalExcessMm: number;
  cumulativeRunoffMm: number;
  directRunoffM3s: number;
  totalDischargeM3s: number;
}

export interface SimulationResult {
  effectiveCN: number;
  retentionSMm: number;
  initialAbstractionMm: number;
  totalRunoffDepthMm: number;
  runoffCoefficientSCS: number;
  runoffVolumeM3: number;
  timeToPeakHr: number;
  scsPeakDischargeM3s: number;
  rationalIntensityMmHr: number;
  rationalPeakDischargeM3s: number;
  peakDifferencePct: number;
  series: HydrographPoint[];
}

/**
 * Official NRCS Dimensionless Curvilinear Unit Hydrograph (t/Tp vs q/qp)
 */
const NRCS_DUH: ReadonlyArray<[number, number]> = [
  [0.0, 0.0], [0.1, 0.03], [0.2, 0.1], [0.3, 0.19], [0.4, 0.31],
  [0.5, 0.47], [0.6, 0.66], [0.7, 0.82], [0.8, 0.93], [0.9, 0.99],
  [1.0, 1.0], [1.1, 0.99], [1.2, 0.93], [1.3, 0.86], [1.4, 0.78],
  [1.5, 0.68], [1.6, 0.56], [1.7, 0.46], [1.8, 0.39], [1.9, 0.33],
  [2.0, 0.28], [2.2, 0.207], [2.4, 0.147], [2.6, 0.107], [2.8, 0.077],
  [3.0, 0.055], [3.2, 0.04], [3.4, 0.029], [3.6, 0.021], [3.8, 0.015],
  [4.0, 0.011], [4.5, 0.005], [5.0, 0.0],
];

/** Adjust AMC II Curve Number to AMC I (Dry) or AMC III (Wet) per Chow et al. (1988). */
export function adjustCNForAMC(cnII: number, amc: AMCCondition): number {
  const clamped = Math.min(98, Math.max(30, cnII));
  if (amc === 'I') {
    return Number(((4.2 * clamped) / (10 - 0.058 * clamped)).toFixed(2));
  }
  if (amc === 'III') {
    return Number(((23 * clamped) / (10 + 0.13 * clamped)).toFixed(2));
  }
  return Number(clamped.toFixed(2));
}

/** Compute SCS-CN cumulative direct runoff depth Q (mm) for cumulative rainfall P (mm). */
export function computeSCSRunoffMm(
  precipMm: number,
  effectiveCN: number,
  lambdaIa = 0.2
): { S: number; Ia: number; Q: number } {
  const S = 25400 / effectiveCN - 254;
  const Ia = lambdaIa * S;
  const Q = precipMm <= Ia ? 0 : Math.pow(precipMm - Ia, 2) / (precipMm - Ia + S);
  return { S, Ia, Q };
}

/** Linearly interpolate NRCS Dimensionless Unit Hydrograph ordinate q/qp at ratio t/Tp. */
function interpolateDUH(ratio: number): number {
  if (ratio <= 0 || ratio >= 5.0) return 0;
  for (let i = 0; i < NRCS_DUH.length - 1; i++) {
    const [t0, q0] = NRCS_DUH[i];
    const [t1, q1] = NRCS_DUH[i + 1];
    if (ratio >= t0 && ratio <= t1) {
      return q0 + ((ratio - t0) / (t1 - t0)) * (q1 - q0);
    }
  }
  return 0;
}

/** Generate incremental design storm hyetograph (mm per step). */
function buildHyetograph(
  totalMm: number,
  nSteps: number,
  profile: StormProfile
): number[] {
  if (nSteps <= 1) return [totalMm];
  if (profile === 'uniform') {
    return Array.from({ length: nSteps }, () => totalMm / nSteps);
  }
  // Peaked Alternating-Block style distribution centered at ~45% of storm duration
  const rawWeights: number[] = [];
  for (let i = 0; i < nSteps; i++) {
    rawWeights.push(1 / Math.pow(i + 1, 0.72));
  }
  const sumW = rawWeights.reduce((a, b) => a + b, 0);
  const sortedBlocks = rawWeights.map((w) => (w / sumW) * totalMm);

  const arranged = new Array<number>(nSteps).fill(0);
  const center = Math.floor(nSteps * 0.45);
  arranged[center] = sortedBlocks[0];
  let left = center - 1;
  let right = center + 1;
  for (let k = 1; k < nSteps; k++) {
    if (k % 2 === 1 && right < nSteps) {
      arranged[right++] = sortedBlocks[k];
    } else if (left >= 0) {
      arranged[left--] = sortedBlocks[k];
    } else if (right < nSteps) {
      arranged[right++] = sortedBlocks[k];
    }
  }
  return arranged;
}

/** Run full SCS-CN rainfall-runoff + NRCS Unit Hydrograph + Rational Method comparison. */
export function runHydrologySimulation(input: SimulationInput): SimulationResult {
  const dt = input.timeStepHr ?? 0.25;
  const effectiveCN = adjustCNForAMC(input.cnII, input.amc);
  const { S, Ia, Q: totalRunoffDepthMm } = computeSCSRunoffMm(
    input.totalRainfallMm,
    effectiveCN,
    input.lambdaIa
  );

  // 1. Storm Hyetograph & Incremental Excess Rainfall
  const nStormSteps = Math.max(1, Math.round(input.stormDurationHr / dt));
  const incRain = buildHyetograph(input.totalRainfallMm, nStormSteps, input.stormProfile);

  const cumRain: number[] = [];
  const cumRunoff: number[] = [];
  const incExcess: number[] = [];
  let runningP = 0;
  let prevQ = 0;

  for (let i = 0; i < nStormSteps; i++) {
    runningP += incRain[i];
    const { Q } = computeSCSRunoffMm(runningP, effectiveCN, input.lambdaIa);
    cumRain.push(runningP);
    cumRunoff.push(Q);
    incExcess.push(Math.max(0, Q - prevQ));
    prevQ = Q;
  }

  // 2. NRCS Unit Hydrograph (m³/s per 1 mm excess rainfall)
  const lagHr = 0.6 * input.timeOfConcentrationHr;
  const Tp = dt / 2 + lagHr;
  const qpUnit = (0.208 * input.watershedAreaKm2) / Tp;

  const nUhSteps = Math.max(6, Math.ceil((5.0 * Tp) / dt) + 1);
  const unitHydrograph: number[] = [];
  for (let j = 0; j < nUhSteps; j++) {
    const t = j * dt;
    unitHydrograph.push(qpUnit * interpolateDUH(t / Tp));
  }

  // 3. Discrete Convolution -> Direct Runoff Hydrograph (m³/s)
  const totalSteps = nStormSteps + nUhSteps - 1;
  const series: HydrographPoint[] = [];
  let maxDischarge = input.baseflowM3s;
  let peakTimeHr = 0;

  for (let n = 0; n < totalSteps; n++) {
    let directQ = 0;
    for (let m = 0; m < nStormSteps; m++) {
      const uIdx = n - m;
      if (uIdx >= 0 && uIdx < nUhSteps) {
        directQ += incExcess[m] * unitHydrograph[uIdx];
      }
    }
    const totalQ = directQ + input.baseflowM3s;
    const tHr = Number((n * dt).toFixed(2));
    if (totalQ > maxDischarge) {
      maxDischarge = totalQ;
      peakTimeHr = tHr;
    }

    series.push({
      timeHr: tHr,
      incrementalRainMm: Number((incRain[n] ?? 0).toFixed(2)),
      cumulativeRainMm: Number((cumRain[n] ?? input.totalRainfallMm).toFixed(2)),
      incrementalExcessMm: Number((incExcess[n] ?? 0).toFixed(2)),
      cumulativeRunoffMm: Number((cumRunoff[n] ?? totalRunoffDepthMm).toFixed(2)),
      directRunoffM3s: Number(directQ.toFixed(3)),
      totalDischargeM3s: Number(totalQ.toFixed(3)),
    });
  }

  // 4. Rational Method Comparison (SI: Qp = C * i * A / 3.6)
  const rationalIntensityMmHr = input.totalRainfallMm / input.stormDurationHr;
  const rationalPeakDischargeM3s =
    (input.rationalC * rationalIntensityMmHr * input.watershedAreaKm2) / 3.6;

  const peakDifferencePct =
    rationalPeakDischargeM3s > 0
      ? ((maxDischarge - rationalPeakDischargeM3s) / rationalPeakDischargeM3s) * 100
      : 0;

  return {
    effectiveCN,
    retentionSMm: Number(S.toFixed(2)),
    initialAbstractionMm: Number(Ia.toFixed(2)),
    totalRunoffDepthMm: Number(totalRunoffDepthMm.toFixed(2)),
    runoffCoefficientSCS:
      input.totalRainfallMm > 0
        ? Number((totalRunoffDepthMm / input.totalRainfallMm).toFixed(3))
        : 0,
    runoffVolumeM3: Math.round(totalRunoffDepthMm * input.watershedAreaKm2 * 1000),
    timeToPeakHr: peakTimeHr,
    scsPeakDischargeM3s: Number(maxDischarge.toFixed(2)),
    rationalIntensityMmHr: Number(rationalIntensityMmHr.toFixed(2)),
    rationalPeakDischargeM3s: Number(rationalPeakDischargeM3s.toFixed(2)),
    peakDifferencePct: Number(peakDifferencePct.toFixed(1)),
    series,
  };
}