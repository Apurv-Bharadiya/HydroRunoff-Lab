import type { SimulationInput, SimulationResult } from '../engine/hydrology';

/** Download an RFC-4180 CSV with full engineering metadata header + time-series table. */
export function exportEngineeringCSV(
  scenarioName: string,
  inputA: SimulationInput,
  resA: SimulationResult,
  compareEnabled: boolean,
  resB?: SimulationResult
): void {
  const metaLines = [
    `# HydroRunoff-Lab Engineering Runoff Report`,
    `# Scenario,${scenarioName}`,
    `# Watershed Area (km2),${inputA.watershedAreaKm2}`,
    `# Curve Number (CN II / Effective),${inputA.cnII} / ${resA.effectiveCN} (AMC ${inputA.amc})`,
    `# Retention S (mm) / Initial Abstraction Ia (mm),${resA.retentionSMm} / ${resA.initialAbstractionMm} (lambda=${inputA.lambdaIa})`,
    `# Design Storm (mm / hr / Profile),${inputA.totalRainfallMm} / ${inputA.stormDurationHr} / ${inputA.stormProfile}`,
    `# Time of Concentration Tc (hr),${inputA.timeOfConcentrationHr}`,
    `# SCS Peak Discharge (m3/s) / Time to Peak (hr),${resA.scsPeakDischargeM3s} / ${resA.timeToPeakHr}`,
    `# Rational Peak Discharge (m3/s),${resA.rationalPeakDischargeM3s} (C=${inputA.rationalC}, i=${resA.rationalIntensityMmHr} mm/hr)`,
    ``,
  ];

  const headers = [
    'Time_hr',
    'Incremental_Rain_mm',
    'Cumulative_Rain_mm',
    'Incremental_Excess_mm',
    'Cumulative_Runoff_mm',
    'Direct_Runoff_A_m3s',
    'Total_Discharge_A_m3s',
    ...(compareEnabled && resB ? ['Total_Discharge_B_m3s'] : []),
  ];

  const rows = resA.series.map((p, idx) => {
    const base = [
      p.timeHr,
      p.incrementalRainMm,
      p.cumulativeRainMm,
      p.incrementalExcessMm,
      p.cumulativeRunoffMm,
      p.directRunoffM3s,
      p.totalDischargeM3s,
    ];
    if (compareEnabled && resB) {
      base.push(resB.series[idx]?.totalDischargeM3s ?? 0);
    }
    return base.join(',');
  });

  const csvContent = [...metaLines, headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `HydroRunoff_CN${resA.effectiveCN}_P${inputA.totalRainfallMm}mm.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Internal helper: render the 1800x1050 Retina HEC-HMS figure and return a PNG Data URL. */
function renderPublicationChartDataUrl(
  inputA: SimulationInput,
  resA: SimulationResult,
  compareEnabled: boolean,
  resB?: SimulationResult
): string {
  const W = 1800;
  const H = 1050;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 30px Inter, sans-serif';
  ctx.fillText('HydroRunoff-Lab — NRCS SCS-CN Rainfall-Runoff Hydrograph', 64, 82);

  ctx.fillStyle = '#475569';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  const subtitle = `A = ${inputA.watershedAreaKm2} km²  |  CN(eff) = ${resA.effectiveCN} (AMC ${inputA.amc})  |  P = ${inputA.totalRainfallMm} mm (${inputA.stormDurationHr} hr)  |  Tc = ${inputA.timeOfConcentrationHr} hr  |  Qp(SCS) = ${resA.scsPeakDischargeM3s} m³/s`;
  ctx.fillText(subtitle, 64, 118);

  const padL = 120;
  const padR = 110;
  const plotW = W - padL - padR;
  const hyetoTop = 165;
  const hyetoH = 210;
  const hydroTop = 415;
  const hydroH = 490;

  const maxTime = Math.max(
    resA.series[resA.series.length - 1]?.timeHr ?? 10,
    compareEnabled && resB ? (resB.series[resB.series.length - 1]?.timeHr ?? 10) : 0
  );
  const maxRain = Math.max(1, ...resA.series.map((p) => p.incrementalRainMm)) * 1.15;
  const maxQ =
    Math.max(
      resA.scsPeakDischargeM3s,
      resA.rationalPeakDischargeM3s,
      compareEnabled && resB ? resB.scsPeakDischargeM3s : 0,
      1
    ) * 1.15;

  const xOf = (t: number) => padL + (t / maxTime) * plotW;
  const yRain = (mm: number) => hyetoTop + (mm / maxRain) * hyetoH;
  const yFlow = (q: number) => hydroTop + hydroH - (q / maxQ) * hydroH;

  // Inverted Hyetograph
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(padL, hyetoTop, plotW, hyetoH);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(padL, hyetoTop, plotW, hyetoH);

  ctx.font = '500 15px "JetBrains Mono", monospace';
  for (let i = 0; i <= 4; i++) {
    const val = (maxRain / 4) * i;
    const y = yRain(val);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'right';
    ctx.fillText(val.toFixed(1), padL - 12, y + 5);
  }

  const dt = inputA.timeStepHr ?? 0.25;
  const barW = Math.max(4, (dt / maxTime) * plotW * 0.78);
  for (const pt of resA.series) {
    if (pt.incrementalRainMm <= 0) continue;
    const x = xOf(pt.timeHr);
    ctx.fillStyle = '#bfdbfe';
    ctx.fillRect(x, hyetoTop, barW, yRain(pt.incrementalRainMm) - hyetoTop);
    if (pt.incrementalExcessMm > 0) {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(x, hyetoTop, barW, yRain(pt.incrementalExcessMm) - hyetoTop);
    }
  }

  ctx.save();
  ctx.translate(48, hyetoTop + hyetoH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '600 17px Inter, sans-serif';
  ctx.fillText('Rainfall (mm)', 0, 0);
  ctx.restore();

  // Hydrograph
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(padL, hydroTop, plotW, hydroH);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(padL, hydroTop, plotW, hydroH);

  ctx.font = '500 15px "JetBrains Mono", monospace';
  for (let i = 0; i <= 5; i++) {
    const val = (maxQ / 5) * i;
    const y = yFlow(val);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'right';
    ctx.fillText(val.toFixed(1), padL - 12, y + 5);
  }

  const nTicks = 8;
  for (let i = 0; i <= nTicks; i++) {
    const t = (maxTime / nTicks) * i;
    const x = xOf(t);
    ctx.strokeStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(x, hydroTop);
    ctx.lineTo(x, hydroTop + hydroH);
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'center';
    ctx.fillText(`${t.toFixed(1)} h`, x, hydroTop + hydroH + 28);
  }

  const yRat = yFlow(resA.rationalPeakDischargeM3s);
  ctx.save();
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.moveTo(padL, yRat);
  ctx.lineTo(padL + plotW, yRat);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#b45309';
  ctx.textAlign = 'right';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(`Rational Qp = ${resA.rationalPeakDischargeM3s} m³/s`, padL + plotW - 10, yRat - 8);

  ctx.beginPath();
  resA.series.forEach((p, idx) => {
    const x = xOf(p.timeHr);
    const y = yFlow(p.totalDischargeM3s);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.lineTo(xOf(resA.series[resA.series.length - 1].timeHr), hydroTop + hydroH);
  ctx.lineTo(xOf(resA.series[0].timeHr), hydroTop + hydroH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(29, 78, 216, 0.10)';
  ctx.fill();

  if (compareEnabled && resB) {
    ctx.save();
    ctx.beginPath();
    resB.series.forEach((p, idx) => {
      const x = xOf(p.timeHr);
      const y = yFlow(p.totalDischargeM3s);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(48, hydroTop + hydroH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 18px Inter, sans-serif';
  ctx.fillText('Discharge Q (m³/s)', 0, 0);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 18px Inter, sans-serif';
  ctx.fillText('Elapsed Time (hours)', padL + plotW / 2, hydroTop + hydroH + 62);

  ctx.textAlign = 'left';
  ctx.font = '500 15px Inter, sans-serif';
  let lx = padL;
  const ly = H - 46;
  const drawLegend = (color: string, label: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(lx, ly - 12, 18, 12);
    ctx.fillStyle = '#334155';
    ctx.fillText(label, lx + 26, ly);
    lx += ctx.measureText(label).width + 62;
  };
  drawLegend('#bfdbfe', 'Total Rainfall');
  drawLegend('#1d4ed8', 'Effective Excess & Scenario A Hydrograph');
  if (compareEnabled && resB) drawLegend('#0f766e', 'Scenario B Overlay');
  drawLegend('#d97706', 'Rational Method Peak');

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = '400 14px "JetBrains Mono", monospace';
  ctx.fillText('Generated by HydroRunoff-Lab | github.com/Apurv-Bharadiya/HydroRunoff-Lab', W - 56, ly);

  return canvas.toDataURL('image/png');
}

/** Download the 1800x1050 Retina PNG engineering figure. */
export function exportPublicationPNG(
  inputA: SimulationInput,
  resA: SimulationResult,
  compareEnabled: boolean,
  resB?: SimulationResult
): void {
  const pngUrl = renderPublicationChartDataUrl(inputA, resA, compareEnabled, resB);
  if (!pngUrl) return;
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `HydroRunoff_Figure_CN${resA.effectiveCN}_P${inputA.totalRainfallMm}mm.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Generate a formal, multi-page, white-paper A4 Engineering Calculation Report
 * (complete derivations, embedded Retina chart, Scenario A vs B table, and full ordinate table).
 */
export function exportEngineeringPDFReport(
  inputA: SimulationInput,
  resA: SimulationResult,
  compareEnabled: boolean,
  inputB?: SimulationInput,
  resB?: SimulationResult
): void {
  const chartDataUrl = renderPublicationChartDataUrl(inputA, resA, compareEnabled, resB);
  const dt = inputA.timeStepHr ?? 0.25;
  const lagHr = Number((0.6 * inputA.timeOfConcentrationHr).toFixed(3));
  const tpUnit = Number((dt / 2 + lagHr).toFixed(3));
  const qpUnit = Number(((0.208 * inputA.watershedAreaKm2) / tpUnit).toFixed(3));
  const generatedAt = new Date().toLocaleString();

  const deltaPeakPct =
    compareEnabled && resB && resA.scsPeakDischargeM3s > 0
      ? (((resB.scsPeakDischargeM3s - resA.scsPeakDischargeM3s) / resA.scsPeakDischargeM3s) * 100).toFixed(1)
      : null;

  const tableRowsHtml = resA.series
    .map((p, idx) => {
      const qB = compareEnabled && resB ? (resB.series[idx]?.totalDischargeM3s ?? 0).toFixed(3) : '';
      return `<tr>
        <td>${p.timeHr.toFixed(2)}</td>
        <td>${p.incrementalRainMm.toFixed(2)}</td>
        <td>${p.cumulativeRainMm.toFixed(2)}</td>
        <td>${p.incrementalExcessMm.toFixed(2)}</td>
        <td>${p.cumulativeRunoffMm.toFixed(2)}</td>
        <td>${p.directRunoffM3s.toFixed(3)}</td>
        <td><strong>${p.totalDischargeM3s.toFixed(3)}</strong></td>
        ${compareEnabled && resB ? `<td>${qB}</td>` : ''}
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>HydroRunoff-Lab — Engineering Calculation Report</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Inter', -apple-system, Segoe UI, sans-serif; color: #0f172a; background: #ffffff; margin: 0; font-size: 11px; line-height: 1.45; }
  .header { border-bottom: 2px solid #1d4ed8; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
  .header h1 { margin: 0; font-size: 18px; color: #0f172a; }
  .header .sub { color: #475569; font-size: 11px; margin-top: 2px; }
  .header .meta { text-align: right; font-family: ui-monospace, monospace; font-size: 10px; color: #475569; }
  h2 { font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.04em; color: #1e3a8a; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 16px 0 8px; page-break-after: avoid; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
  .kpi .lbl { font-size: 9.5px; text-transform: uppercase; color: #64748b; font-weight: 600; }
  .kpi .val { font-family: ui-monospace, monospace; font-size: 15px; font-weight: 700; color: #0f172a; margin-top: 2px; }
  .kpi .note { font-family: ui-monospace, monospace; font-size: 9.5px; color: #475569; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
  th { background: #f1f5f9; font-weight: 600; color: #1e293b; }
  .num td, .num th { font-family: ui-monospace, monospace; text-align: right; }
  .num td:first-child, .num th:first-child { text-align: left; }
  .eq-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; page-break-inside: avoid; }
  .eq-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; font-family: ui-monospace, monospace; font-size: 10px; }
  .eq-title { font-family: 'Inter', sans-serif; font-weight: 700; color: #1d4ed8; font-size: 10.5px; margin-bottom: 3px; }
  .figure-wrap { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px; background: #ffffff; page-break-inside: avoid; }
  .figure-wrap img { width: 100%; height: auto; display: block; }
  .page-break { page-break-before: always; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  .footer { margin-top: 14px; border-top: 1px solid #cbd5e1; padding-top: 6px; font-size: 9.5px; color: #64748b; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>HydroRunoff-Lab — Hydrological Calculation Report</h1>
      <div class="sub">NRCS TR-55 SCS-CN Rainfall-Runoff, Dimensionless Unit Hydrograph &amp; Rational Method Analysis (SI Units)</div>
    </div>
    <div class="meta">
      <div>Generated: ${generatedAt}</div>
      <div>Standard: NRCS TR-55 / NEH-4</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><div class="lbl">SCS Peak Discharge</div><div class="val">${resA.scsPeakDischargeM3s.toFixed(2)} m³/s</div><div class="note">Time to Peak Tp = ${resA.timeToPeakHr} hr</div></div>
    <div class="kpi"><div class="lbl">Direct Runoff Depth (Q)</div><div class="val">${resA.totalRunoffDepthMm.toFixed(2)} mm</div><div class="note">Runoff Ratio Q/P = ${(resA.runoffCoefficientSCS * 100).toFixed(1)}%</div></div>
    <div class="kpi"><div class="lbl">Total Runoff Volume</div><div class="val">${(resA.runoffVolumeM3 / 1_000_000).toFixed(3)} MCM</div><div class="note">${resA.runoffVolumeM3.toLocaleString()} m³</div></div>
    <div class="kpi"><div class="lbl">Rational Method Peak</div><div class="val">${resA.rationalPeakDischargeM3s.toFixed(2)} m³/s</div><div class="note">SCS vs Rational: ${resA.peakDifferencePct > 0 ? '+' : ''}${resA.peakDifferencePct}%</div></div>
  </div>

  <h2>1. Watershed &amp; Design Storm Input Parameters (Scenario A)</h2>
  <table>
    <tbody>
      <tr><th>Watershed Area (A)</th><td>${inputA.watershedAreaKm2} km²</td><th>Antecedent Moisture (AMC)</th><td>AMC ${inputA.amc} (CN II = ${inputA.cnII} → CN eff = ${resA.effectiveCN})</td></tr>
      <tr><th>Total Design Rainfall (P)</th><td>${inputA.totalRainfallMm} mm</td><th>Initial Abstraction Ratio (λ)</th><td>${inputA.lambdaIa} (Ia = ${resA.initialAbstractionMm} mm)</td></tr>
      <tr><th>Storm Duration (D)</th><td>${inputA.stormDurationHr} hr (Δt = ${dt} hr)</td><th>Storm Hyetograph Profile</th><td>${inputA.stormProfile === 'alternating_block' ? 'Alternating Block (Peaked)' : 'Uniform Intensity'}</td></tr>
      <tr><th>Time of Concentration (Tc)</th><td>${inputA.timeOfConcentrationHr} hr</td><th>Constant Baseflow (Qb)</th><td>${inputA.baseflowM3s} m³/s</td></tr>
      <tr><th>Rational Runoff Coeff. (C)</th><td>${inputA.rationalC}</td><th>Mean Storm Intensity (i = P/D)</th><td>${resA.rationalIntensityMmHr} mm/hr</td></tr>
    </tbody>
  </table>

  <h2>2. Step-by-Step Governing Equations &amp; Substitutions</h2>
  <div class="eq-grid">
    <div class="eq-box">
      <div class="eq-title">2.1 AMC Curve Number Adjustment (Chow et al., 1988)</div>
      CN_II = ${inputA.cnII}, Condition = AMC ${inputA.amc}<br/>
      <strong>CN_eff = ${resA.effectiveCN}</strong>
    </div>
    <div class="eq-box">
      <div class="eq-title">2.2 Potential Maximum Retention (S)</div>
      S = (25400 / CN_eff) − 254<br/>
      S = (25400 / ${resA.effectiveCN}) − 254 = <strong>${resA.retentionSMm} mm</strong>
    </div>
    <div class="eq-box">
      <div class="eq-title">2.3 Initial Abstraction (Ia)</div>
      Ia = λ · S = ${inputA.lambdaIa} × ${resA.retentionSMm}<br/>
      <strong>Ia = ${resA.initialAbstractionMm} mm</strong>
    </div>
    <div class="eq-box">
      <div class="eq-title">2.4 SCS-CN Cumulative Direct Runoff (Q)</div>
      Q = (P − Ia)² / (P − Ia + S)<br/>
      Q = (${inputA.totalRainfallMm} − ${resA.initialAbstractionMm})² / (${inputA.totalRainfallMm} − ${resA.initialAbstractionMm} + ${resA.retentionSMm}) = <strong>${resA.totalRunoffDepthMm} mm</strong>
    </div>
    <div class="eq-box">
      <div class="eq-title">2.5 NRCS Unit Hydrograph Parameters (SI)</div>
      Lag t_L = 0.6 · Tc = ${lagHr} hr · Tp = Δt/2 + t_L = ${tpUnit} hr<br/>
      Unit Peak q_p = (0.208 · A) / Tp = <strong>${qpUnit} m³/s per mm</strong>
    </div>
    <div class="eq-box">
      <div class="eq-title">2.6 Rational Method Verification (SI)</div>
      Qp = (C · i · A) / 3.6 = (${inputA.rationalC} × ${resA.rationalIntensityMmHr} × ${inputA.watershedAreaKm2}) / 3.6<br/>
      <strong>Qp,rational = ${resA.rationalPeakDischargeM3s} m³/s</strong>
    </div>
  </div>

  <h2>3. Combined Storm Hyetograph &amp; Runoff Hydrograph</h2>
  <div class="figure-wrap">
    <img src="${chartDataUrl}" alt="HydroRunoff-Lab Hydrograph" />
  </div>

  ${
    compareEnabled && resB && inputB
      ? `<h2>4. Scenario A (Baseline) vs. Scenario B (Proposed) Impact Summary</h2>
  <table>
    <thead><tr><th>Metric</th><th>Scenario A (Baseline)</th><th>Scenario B (Proposed)</th><th>Net Change (B − A)</th></tr></thead>
    <tbody>
      <tr><td>Effective Curve Number</td><td>${resA.effectiveCN}</td><td>${resB.effectiveCN}</td><td>${(resB.effectiveCN - resA.effectiveCN).toFixed(2)}</td></tr>
      <tr><td>Time of Concentration Tc</td><td>${inputA.timeOfConcentrationHr} hr</td><td>${inputB.timeOfConcentrationHr} hr</td><td>${(inputB.timeOfConcentrationHr - inputA.timeOfConcentrationHr).toFixed(2)} hr</td></tr>
      <tr><td>Direct Runoff Depth (Q)</td><td>${resA.totalRunoffDepthMm} mm</td><td>${resB.totalRunoffDepthMm} mm</td><td>${(resB.totalRunoffDepthMm - resA.totalRunoffDepthMm).toFixed(2)} mm</td></tr>
      <tr><td>SCS Peak Discharge (Qp)</td><td>${resA.scsPeakDischargeM3s} m³/s</td><td>${resB.scsPeakDischargeM3s} m³/s</td><td><strong>${(resB.scsPeakDischargeM3s - resA.scsPeakDischargeM3s).toFixed(2)} m³/s (${deltaPeakPct}%)</strong></td></tr>
      <tr><td>Total Runoff Volume</td><td>${resA.runoffVolumeM3.toLocaleString()} m³</td><td>${resB.runoffVolumeM3.toLocaleString()} m³</td><td><strong>${(resB.runoffVolumeM3 - resA.runoffVolumeM3).toLocaleString()} m³</strong></td></tr>
    </tbody>
  </table>`
      : ''
  }

  <div class="page-break"></div>
  <h2>${compareEnabled && resB ? '5' : '4'}. Complete Time-Series Hydrograph Ordinates (Δt = ${dt} hr)</h2>
  <table class="num">
    <thead>
      <tr>
        <th>Time (hr)</th>
        <th>ΔP (mm)</th>
        <th>Cum. P (mm)</th>
        <th>ΔQ (mm)</th>
        <th>Cum. Q (mm)</th>
        <th>Direct Q (m³/s)</th>
        <th>Total Q_A (m³/s)</th>
        ${compareEnabled && resB ? '<th>Total Q_B (m³/s)</th>' : ''}
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
  </table>

  <div class="footer">
    <span>HydroRunoff-Lab — Open-Source Water Resources Engineering Workbench</span>
    <span>github.com/Apurv-Bharadiya/HydroRunoff-Lab</span>
  </div>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'width=1024,height=800');
  if (!printWin) {
    alert('Please allow pop-ups for localhost to generate the full A4 PDF Engineering Report.');
    return;
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => printWin.print(), 350);
}