import { describe, expect, it } from 'vitest';
import { adjustCNForAMC, computeSCSRunoffMm, runHydrologySimulation } from './hydrology';

describe('SCS-CN Hydrology Engine', () => {
  it('adjusts AMC II Curve Number properly for AMC I (dry) and AMC III (wet)', () => {
    expect(adjustCNForAMC(80, 'II')).toBe(80);
    expect(adjustCNForAMC(80, 'I')).toBeCloseTo(62.69, 1);
    expect(adjustCNForAMC(80, 'III')).toBeCloseTo(90.2, 1);
  });

  it('returns zero runoff when rainfall is below initial abstraction Ia', () => {
    const { Ia, Q } = computeSCSRunoffMm(5, 75, 0.2);
    expect(Ia).toBeGreaterThan(5);
    expect(Q).toBe(0);
  });

  it('computes textbook SCS-CN runoff depth accurately for CN=80, P=100 mm', () => {
    const { S, Ia, Q } = computeSCSRunoffMm(100, 80, 0.2);
    expect(S).toBeCloseTo(63.5, 2);
    expect(Ia).toBeCloseTo(12.7, 2);
    expect(Q).toBeCloseTo(50.55, 1);
  });

  it('produces positive peak discharge and exact Rational Method SI calculation', () => {
    const res = runHydrologySimulation({
      watershedAreaKm2: 12,
      cnII: 85,
      amc: 'II',
      lambdaIa: 0.2,
      totalRainfallMm: 90,
      stormDurationHr: 3,
      timeOfConcentrationHr: 1.5,
      baseflowM3s: 1.0,
      stormProfile: 'alternating_block',
      rationalC: 0.65,
    });
    // Rational Method: C=0.65, i=30 mm/hr, A=12 km² -> (0.65 * 30 * 12)/3.6 = 65.0 m³/s
    expect(res.rationalPeakDischargeM3s).toBeCloseTo(65.0, 2);
    expect(res.scsPeakDischargeM3s).toBeGreaterThan(res.series[0].totalDischargeM3s);
    expect(res.runoffVolumeM3).toBeGreaterThan(0);
  });
});