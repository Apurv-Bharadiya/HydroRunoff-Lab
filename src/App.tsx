import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Calculator,
  Download,
  Droplets,
  FileText,
  GitCompare,
  Image as ImageIcon,
  Layers,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  runHydrologySimulation,
  type AMCCondition,
  type SimulationInput,
  type StormProfile,
} from './engine/hydrology';
import { TR55_LAND_USES, type SoilGroup } from './data/cnTable';
import {
  exportEngineeringCSV,
  exportEngineeringPDFReport,
  exportPublicationPNG,
} from './utils/exportUtils';

type WorkspaceTab = 'hydrograph' | 'composite_cn' | 'compare' | 'equations';

interface CNParcel {
  id: string;
  landUseId: string;
  hsg: SoilGroup;
  areaKm2: number;
}

const BASELINE_PRESET: SimulationInput = {
  watershedAreaKm2: 18,
  cnII: 76,
  amc: 'II',
  lambdaIa: 0.2,
  totalRainfallMm: 110,
  stormDurationHr: 4,
  timeOfConcentrationHr: 2.2,
  baseflowM3s: 1.5,
  stormProfile: 'alternating_block',
  rationalC: 0.45,
  timeStepHr: 0.25,
};

const URBANIZED_PRESET: SimulationInput = {
  ...BASELINE_PRESET,
  cnII: 90,
  timeOfConcentrationHr: 1.35,
  rationalC: 0.78,
};

const INITIAL_PARCELS: CNParcel[] = [
  { id: 'p1', landUseId: 'res_high', hsg: 'B', areaKm2: 7.5 },
  { id: 'p2', landUseId: 'commercial', hsg: 'C', areaKm2: 4.5 },
  { id: 'p3', landUseId: 'open_good', hsg: 'B', areaKm2: 6.0 },
];

export default function App() {
  const [dark, setDark] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('hydrograph');
  const [activeScenario, setActiveScenario] = useState<'A' | 'B'>('A');
  const [compareEnabled, setCompareEnabled] = useState(true);

  const [scenarioA, setScenarioA] = useState<SimulationInput>(BASELINE_PRESET);
  const [scenarioB, setScenarioB] = useState<SimulationInput>(URBANIZED_PRESET);
  const [parcels, setParcels] = useState<CNParcel[]>(INITIAL_PARCELS);

  const currentInput = activeScenario === 'A' ? scenarioA : scenarioB;
  const setCurrentInput = activeScenario === 'A' ? setScenarioA : setScenarioB;

  const resA = useMemo(() => runHydrologySimulation(scenarioA), [scenarioA]);
  const resB = useMemo(() => runHydrologySimulation(scenarioB), [scenarioB]);
  const activeRes = activeScenario === 'A' ? resA : resB;

  const combinedSeries = useMemo(() => {
    const maxLen = Math.max(resA.series.length, compareEnabled ? resB.series.length : 0);
    return Array.from({ length: maxLen }, (_, idx) => {
      const a = resA.series[idx];
      const b = resB.series[idx];
      return {
        timeHr: a?.timeHr ?? b?.timeHr ?? Number((idx * 0.25).toFixed(2)),
        incRain: a?.incrementalRainMm ?? 0,
        incExcess: a?.incrementalExcessMm ?? 0,
        totalA: a?.totalDischargeM3s ?? 0,
        directA: a?.directRunoffM3s ?? 0,
        totalB: b?.totalDischargeM3s ?? 0,
      };
    });
  }, [resA, resB, compareEnabled]);

  const compositeSummary = useMemo(() => {
    let totalArea = 0;
    let weightedCN = 0;
    let weightedC = 0;
    for (const p of parcels) {
      const entry = TR55_LAND_USES.find((u) => u.id === p.landUseId);
      if (!entry || p.areaKm2 <= 0) continue;
      totalArea += p.areaKm2;
      weightedCN += entry.cn[p.hsg] * p.areaKm2;
      weightedC += entry.rationalC * p.areaKm2;
    }
    return {
      totalArea: Number(totalArea.toFixed(2)),
      cnII: totalArea > 0 ? Math.round(weightedCN / totalArea) : 75,
      rationalC: totalArea > 0 ? Number((weightedC / totalArea).toFixed(2)) : 0.5,
    };
  }, [parcels]);

  const updateField = <K extends keyof SimulationInput>(key: K, value: SimulationInput[K]) => {
    setCurrentInput((prev) => ({ ...prev, [key]: value }));
  };

  const applyCompositeToScenario = () => {
    if (compositeSummary.totalArea <= 0) return;
    setCurrentInput((prev) => ({
      ...prev,
      watershedAreaKm2: compositeSummary.totalArea,
      cnII: compositeSummary.cnII,
      rationalC: compositeSummary.rationalC,
    }));
    setActiveTab('hydrograph');
  };

  const bgApp = dark ? 'bg-[#0b0e14] text-slate-100' : 'bg-[#f8fafc] text-slate-900';
  const bgSurface = dark ? 'bg-[#12161f] border-slate-800' : 'bg-white border-slate-200';
  const bgSubtle = dark ? 'bg-[#0e121a] border-slate-800' : 'bg-slate-50 border-slate-200';
  const textMuted = dark ? 'text-slate-400' : 'text-slate-500';
  const gridStroke = dark ? '#1e293b' : '#e2e8f0';
  const axisStroke = dark ? '#64748b' : '#64748b';
  const tooltipStyle = {
    backgroundColor: dark ? '#0f172a' : '#ffffff',
    borderColor: dark ? '#334155' : '#cbd5e1',
    color: dark ? '#f8fafc' : '#0f172a',
    fontSize: '12px',
    borderRadius: '8px',
  };

  const deltaPeakPct =
    resA.scsPeakDischargeM3s > 0
      ? (((resB.scsPeakDischargeM3s - resA.scsPeakDischargeM3s) / resA.scsPeakDischargeM3s) * 100).toFixed(1)
      : '0.0';
  const deltaVolM3 = resB.runoffVolumeM3 - resA.runoffVolumeM3;

  return (
    <div className={`${dark ? 'dark' : ''} min-h-screen ${bgApp} transition-colors`}>
      {/* Top Enterprise Workbench Bar */}
      <header className={`no-print sticky top-0 z-20 border-b ${bgSurface}`}>
        <div className="flex h-14 items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white">
              <Droplets className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight">HydroRunoff-Lab</span>
                <span className="rounded border border-blue-600/30 bg-blue-600/10 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-blue-700 dark:text-blue-400">
                  TR-55 / SI
                </span>
              </div>
              <p className={`text-[11px] ${textMuted}`}>
                SCS-CN Rainfall-Runoff &amp; Unit Hydrograph Workbench
              </p>
            </div>
          </div>

          {/* Workspace Tabs */}
          <nav className="hidden items-center gap-1 md:flex">
            {(
              [
                ['hydrograph', 'Hydrograph & Storm', Activity],
                ['composite_cn', 'Composite CN Builder', Layers],
                ['compare', 'Scenario Compare', GitCompare],
                ['equations', 'Equations & Data', Calculator],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === id
                    ? 'bg-blue-700 text-white'
                    : `${textMuted} hover:bg-slate-200/60 dark:hover:bg-slate-800`
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </nav>

          {/* Export & Theme Actions */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() =>
                exportEngineeringCSV(
                  activeScenario === 'A' ? 'Scenario A (Baseline)' : 'Scenario B (Proposed)',
                  scenarioA,
                  resA,
                  compareEnabled,
                  resB
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${bgSubtle} hover:border-blue-600`}
              title="Download CSV with metadata header"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              onClick={() => exportPublicationPNG(scenarioA, resA, compareEnabled, resB)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${bgSubtle} hover:border-blue-600`}
              title="Export 2x Retina Publication Figure (PNG)"
            >
              <ImageIcon className="h-3.5 w-3.5" /> PNG
            </button>
            <button
              onClick={() =>
                exportEngineeringPDFReport(scenarioA, resA, compareEnabled, scenarioB, resB)
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
              title="Generate Multi-Page A4 PDF Engineering Calculation Report"
            >
              <FileText className="h-3.5 w-3.5" /> PDF Report
            </button>
            <button
              onClick={() => setDark((d) => !d)}
              className={`ml-1 rounded-md border p-1.5 ${bgSubtle}`}
              title="Toggle Technical Light / CAD Dark"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="flex gap-1 overflow-x-auto border-t border-slate-200 px-4 py-1.5 dark:border-slate-800 md:hidden">
          {(
            [
              ['hydrograph', 'Hydrograph'],
              ['composite_cn', 'Composite CN'],
              ['compare', 'Compare'],
              ['equations', 'Equations'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium ${
                activeTab === id ? 'bg-blue-700 text-white' : textMuted
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Layout: Fixed Left Technical Inspector + Right Canvas */}
      <div className="mx-auto flex max-w-[1600px] flex-col lg:flex-row">
        {/* Left Inspector */}
        <aside
          className={`no-print w-full shrink-0 border-b lg:min-h-[calc(100vh-3.5rem)] lg:w-80 lg:border-r lg:border-b-0 ${bgSurface}`}
        >
          <div className="space-y-5 p-4">
            {/* Active Scenario Switcher */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Inspector Target
                </span>
                <button
                  onClick={() => {
                    setScenarioA(BASELINE_PRESET);
                    setScenarioB(URBANIZED_PRESET);
                  }}
                  className={`inline-flex items-center gap-1 text-[11px] ${textMuted} hover:text-blue-600`}
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 p-1 dark:border-slate-800">
                <button
                  onClick={() => setActiveScenario('A')}
                  className={`rounded-md py-1.5 text-xs font-semibold ${
                    activeScenario === 'A' ? 'bg-blue-700 text-white' : textMuted
                  }`}
                >
                  Scenario A (Base)
                </button>
                <button
                  onClick={() => setActiveScenario('B')}
                  className={`rounded-md py-1.5 text-xs font-semibold ${
                    activeScenario === 'B' ? 'bg-teal-700 text-white' : textMuted
                  }`}
                >
                  Scenario B (Urban)
                </button>
              </div>
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={compareEnabled}
                  onChange={(e) => setCompareEnabled(e.target.checked)}
                  className="accent-teal-700"
                />
                <span className={textMuted}>Overlay Scenario B on Hydrograph</span>
              </label>
            </div>

            {/* AMC Segmented Control */}
            <div className={`rounded-lg border p-3 ${bgSubtle}`}>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium">Moisture Condition</span>
                <span className="font-mono-num font-semibold text-blue-700 dark:text-blue-400">
                  CN = {activeRes.effectiveCN}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['I', 'II', 'III'] as AMCCondition[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => updateField('amc', m)}
                    className={`rounded py-1 text-xs font-medium ${
                      currentInput.amc === m
                        ? 'bg-blue-700 text-white'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    AMC {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Storm Profile & Lambda */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className={`mb-1 block text-[11px] font-medium ${textMuted}`}>
                  Storm Profile
                </span>
                <select
                  value={currentInput.stormProfile}
                  onChange={(e) => updateField('stormProfile', e.target.value as StormProfile)}
                  className={`w-full rounded-md border px-2 py-1.5 text-xs ${bgSubtle}`}
                >
                  <option value="alternating_block">Alternating Block</option>
                  <option value="uniform">Uniform Storm</option>
                </select>
              </div>
              <div>
                <span className={`mb-1 block text-[11px] font-medium ${textMuted}`}>
                  Ia Ratio (λ)
                </span>
                <select
                  value={currentInput.lambdaIa}
                  onChange={(e) => updateField('lambdaIa', Number(e.target.value))}
                  className={`w-full rounded-md border px-2 py-1.5 font-mono-num text-xs ${bgSubtle}`}
                >
                  <option value={0.2}>0.20 (Standard)</option>
                  <option value={0.05}>0.05 (Urban)</option>
                </select>
              </div>
            </div>

            {/* Precision Parameter Sliders */}
            <div className="space-y-3.5 text-xs">
              {(
                [
                  ['watershedAreaKm2', 'Watershed Area (A)', 1, 200, 1, 'km²'],
                  ['cnII', 'Curve Number (CN II)', 30, 98, 1, ''],
                  ['totalRainfallMm', 'Design Rainfall (P)', 15, 300, 5, 'mm'],
                  ['stormDurationHr', 'Storm Duration (D)', 1, 24, 0.5, 'hr'],
                  ['timeOfConcentrationHr', 'Time of Conc. (Tc)', 0.5, 12, 0.25, 'hr'],
                  ['baseflowM3s', 'Baseflow (Qb)', 0, 20, 0.5, 'm³/s'],
                  ['rationalC', 'Rational Coeff. (C)', 0.1, 0.95, 0.05, ''],
                ] as const
              ).map(([key, label, min, max, step, unit]) => (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-medium">{label}</span>
                    <span className="font-mono-num text-[11px] font-semibold">
                      {currentInput[key]} {unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={currentInput[key]}
                    onChange={(e) => updateField(key, Number(e.target.value))}
                    className="eng-slider w-full"
                  />
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Main Engineering Canvas */}
        <main className="flex-1 space-y-5 p-5">
          {/* Technical Metric Ribbon */}
          <section className={`grid grid-cols-2 divide-y rounded-xl border sm:grid-cols-5 sm:divide-x sm:divide-y-0 ${bgSurface}`}>
            <div className="p-3.5">
              <p className={`text-[11px] font-medium uppercase tracking-wide ${textMuted}`}>
                Peak Discharge (A)
              </p>
              <p className="font-mono-num mt-1 text-xl font-bold text-blue-700 dark:text-blue-400">
                {resA.scsPeakDischargeM3s.toFixed(2)} <span className="text-xs font-normal">m³/s</span>
              </p>
              <p className={`font-mono-num text-[11px] ${textMuted}`}>Tp = {resA.timeToPeakHr} hr</p>
            </div>
            <div className="p-3.5">
              <p className={`text-[11px] font-medium uppercase tracking-wide ${textMuted}`}>
                Runoff Depth (Q)
              </p>
              <p className="font-mono-num mt-1 text-xl font-bold">
                {resA.totalRunoffDepthMm.toFixed(2)} <span className="text-xs font-normal">mm</span>
              </p>
              <p className={`font-mono-num text-[11px] ${textMuted}`}>
                Q/P = {(resA.runoffCoefficientSCS * 100).toFixed(1)}%
              </p>
            </div>
            <div className="p-3.5">
              <p className={`text-[11px] font-medium uppercase tracking-wide ${textMuted}`}>
                Runoff Volume
              </p>
              <p className="font-mono-num mt-1 text-xl font-bold">
                {(resA.runoffVolumeM3 / 1_000_000).toFixed(3)}{' '}
                <span className="text-xs font-normal">MCM</span>
              </p>
              <p className={`font-mono-num text-[11px] ${textMuted}`}>
                S={resA.retentionSMm} · Ia={resA.initialAbstractionMm}
              </p>
            </div>
            <div className="p-3.5">
              <p className={`text-[11px] font-medium uppercase tracking-wide ${textMuted}`}>
                Rational Peak
              </p>
              <p className="font-mono-num mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
                {resA.rationalPeakDischargeM3s.toFixed(2)}{' '}
                <span className="text-xs font-normal">m³/s</span>
              </p>
              <p className={`font-mono-num text-[11px] ${textMuted}`}>
                i = {resA.rationalIntensityMmHr} mm/hr
              </p>
            </div>
            <div className="p-3.5">
              <p className={`text-[11px] font-medium uppercase tracking-wide ${textMuted}`}>
                Scenario B Impact
              </p>
              <p className="font-mono-num mt-1 text-xl font-bold text-teal-700 dark:text-teal-400">
                {Number(deltaPeakPct) >= 0 ? '+' : ''}
                {deltaPeakPct}%
              </p>
              <p className={`font-mono-num text-[11px] ${textMuted}`}>
                Qp(B) = {resB.scsPeakDischargeM3s.toFixed(2)} m³/s
              </p>
            </div>
          </section>

          {/* TAB 1: HEC-HMS Inverted Hyetograph + Hydrograph */}
          {activeTab === 'hydrograph' && (
            <section className={`rounded-xl border p-5 ${bgSurface}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">
                    Combined Storm Hyetograph &amp; Runoff Hydrograph
                  </h2>
                  <p className={`text-xs ${textMuted}`}>
                    Inverted incremental rainfall (top) synchronized with NRCS Unit Hydrograph
                    convolution (bottom)
                  </p>
                </div>
                <span className="font-mono-num rounded border border-slate-200 px-2 py-1 text-[11px] dark:border-slate-700">
                  Δt = {scenarioA.timeStepHr ?? 0.25} hr · NRCS DUH
                </span>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={combinedSeries} syncId="hydroSync" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="timeHr" hide />
                    <YAxis reversed stroke={axisStroke} fontSize={11} unit=" mm" width={58} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="incRain" name="Total Rainfall (mm)" fill="#93c5fd" />
                    <Bar dataKey="incExcess" name="Effective Runoff Excess (mm)" fill="#1d4ed8" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={combinedSeries} syncId="hydroSync" margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="timeHr" stroke={axisStroke} fontSize={11} unit=" h" />
                    <YAxis stroke={axisStroke} fontSize={11} unit=" m³/s" width={58} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <ReferenceLine
                      y={resA.rationalPeakDischargeM3s}
                      stroke="#d97706"
                      strokeDasharray="6 4"
                      label={{
                        value: `Rational Qp (${resA.rationalPeakDischargeM3s} m³/s)`,
                        fill: '#d97706',
                        fontSize: 11,
                        position: 'insideTopRight',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="totalA"
                      name="Scenario A — Total Discharge (m³/s)"
                      stroke="#1d4ed8"
                      fill="#1d4ed8"
                      fillOpacity={0.14}
                      strokeWidth={2.4}
                    />
                    {compareEnabled && (
                      <Area
                        type="monotone"
                        dataKey="totalB"
                        name="Scenario B — Proposed Overlay (m³/s)"
                        stroke="#0f766e"
                        fill="#0f766e"
                        fillOpacity={0.08}
                        strokeWidth={2.2}
                        strokeDasharray="5 4"
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* TAB 2: Multi-Parcel Weighted Composite CN Builder */}
          {activeTab === 'composite_cn' && (
            <section className={`space-y-4 rounded-xl border p-5 ${bgSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">
                    NRCS TR-55 Weighted Composite Curve Number Builder
                  </h2>
                  <p className={`text-xs ${textMuted}`}>
                    Combine multiple urban/rural sub-catchment land uses to compute area-weighted
                    CN II and Rational C.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      setParcels((prev) => [
                        ...prev,
                        { id: `p${Date.now()}`, landUseId: 'res_med', hsg: 'B', areaKm2: 2.0 },
                      ])
                    }
                    className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium ${bgSubtle}`}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Parcel
                  </button>
                  <button
                    onClick={applyCompositeToScenario}
                    className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    Apply to Scenario {activeScenario}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`border-b ${textMuted} border-slate-200 dark:border-slate-800`}>
                    <tr>
                      <th className="py-2 pr-3">TR-55 Land-Use Class</th>
                      <th className="py-2 pr-3">Soil Group (HSG)</th>
                      <th className="py-2 pr-3">Area (km²)</th>
                      <th className="py-2 pr-3">Parcel CN II</th>
                      <th className="py-2 pr-3">Rational C</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {parcels.map((p) => {
                      const entry = TR55_LAND_USES.find((u) => u.id === p.landUseId)!;
                      return (
                        <tr key={p.id}>
                          <td className="py-2 pr-3">
                            <select
                              value={p.landUseId}
                              onChange={(e) =>
                                setParcels((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, landUseId: e.target.value } : x
                                  )
                                )
                              }
                              className={`w-full rounded border px-2 py-1 text-xs ${bgSubtle}`}
                            >
                              {TR55_LAND_USES.map((lu) => (
                                <option key={lu.id} value={lu.id}>
                                  {lu.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 pr-3">
                            <select
                              value={p.hsg}
                              onChange={(e) =>
                                setParcels((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, hsg: e.target.value as SoilGroup } : x
                                  )
                                )
                              }
                              className={`rounded border px-2 py-1 font-mono-num text-xs ${bgSubtle}`}
                            >
                              {(['A', 'B', 'C', 'D'] as SoilGroup[]).map((g) => (
                                <option key={g} value={g}>
                                  HSG {g}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 pr-3">
                            <input
                              type="number"
                              min={0.1}
                              step={0.5}
                              value={p.areaKm2}
                              onChange={(e) =>
                                setParcels((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, areaKm2: Number(e.target.value) } : x
                                  )
                                )
                              }
                              className={`w-24 rounded border px-2 py-1 font-mono-num text-xs ${bgSubtle}`}
                            />
                          </td>
                          <td className="font-mono-num py-2 pr-3 font-semibold">
                            {entry.cn[p.hsg]}
                          </td>
                          <td className="font-mono-num py-2 pr-3">{entry.rationalC}</td>
                          <td className="py-2 text-right">
                            <button
                              onClick={() =>
                                setParcels((prev) =>
                                  prev.length > 1 ? prev.filter((x) => x.id !== p.id) : prev
                                )
                              }
                              className="text-slate-400 hover:text-red-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 ${bgSubtle}`}>
                <div className="font-mono-num text-xs">
                  Total Catchment Area: <strong>{compositeSummary.totalArea} km²</strong>
                </div>
                <div className="font-mono-num text-xs">
                  Weighted Composite CN II:{' '}
                  <strong className="text-blue-700 dark:text-blue-400">
                    {compositeSummary.cnII}
                  </strong>
                </div>
                <div className="font-mono-num text-xs">
                  Weighted Rational C: <strong>{compositeSummary.rationalC}</strong>
                </div>
              </div>
            </section>
          )}

          {/* TAB 3: Scenario A vs Scenario B Comparison */}
          {activeTab === 'compare' && (
            <section className={`space-y-4 rounded-xl border p-5 ${bgSurface}`}>
              <div>
                <h2 className="text-sm font-semibold">
                  Pre-Development (Scenario A) vs. Post-Development (Scenario B) Impact
                </h2>
                <p className={`text-xs ${textMuted}`}>
                  Switch between Scenario A and B in the left inspector to evaluate urbanization,
                  detention, or land-use change effects.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`border-b ${textMuted} border-slate-200 dark:border-slate-800`}>
                    <tr>
                      <th className="py-2 pr-4">Hydrological Metric</th>
                      <th className="py-2 pr-4 text-blue-700 dark:text-blue-400">
                        Scenario A (Baseline)
                      </th>
                      <th className="py-2 pr-4 text-teal-700 dark:text-teal-400">
                        Scenario B (Proposed)
                      </th>
                      <th className="py-2">Net Change (B − A)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono-num dark:divide-slate-800">
                    <tr>
                      <td className="py-2.5 pr-4 font-sans font-medium">Effective Curve Number</td>
                      <td className="py-2.5 pr-4">{resA.effectiveCN}</td>
                      <td className="py-2.5 pr-4">{resB.effectiveCN}</td>
                      <td className="py-2.5">
                        {(resB.effectiveCN - resA.effectiveCN).toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-sans font-medium">Direct Runoff Depth (mm)</td>
                      <td className="py-2.5 pr-4">{resA.totalRunoffDepthMm} mm</td>
                      <td className="py-2.5 pr-4">{resB.totalRunoffDepthMm} mm</td>
                      <td className="py-2.5">
                        {(resB.totalRunoffDepthMm - resA.totalRunoffDepthMm).toFixed(2)} mm
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-sans font-medium">SCS Peak Discharge (m³/s)</td>
                      <td className="py-2.5 pr-4">{resA.scsPeakDischargeM3s} m³/s</td>
                      <td className="py-2.5 pr-4">{resB.scsPeakDischargeM3s} m³/s</td>
                      <td className="py-2.5 font-semibold text-teal-700 dark:text-teal-400">
                        {(resB.scsPeakDischargeM3s - resA.scsPeakDischargeM3s).toFixed(2)} m³/s (
                        {deltaPeakPct}%)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-sans font-medium">Time to Peak Tp (hr)</td>
                      <td className="py-2.5 pr-4">{resA.timeToPeakHr} hr</td>
                      <td className="py-2.5 pr-4">{resB.timeToPeakHr} hr</td>
                      <td className="py-2.5">
                        {(resB.timeToPeakHr - resA.timeToPeakHr).toFixed(2)} hr
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-sans font-medium">
                        Incremental Runoff Volume (Detention Indicator)
                      </td>
                      <td className="py-2.5 pr-4">{resA.runoffVolumeM3.toLocaleString()} m³</td>
                      <td className="py-2.5 pr-4">{resB.runoffVolumeM3.toLocaleString()} m³</td>
                      <td className="py-2.5 font-semibold">
                        {deltaVolM3 >= 0 ? '+' : ''}
                        {deltaVolM3.toLocaleString()} m³
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 4: Live Equations Audit Sheet & Time-Series Table */}
          {activeTab === 'equations' && (
            <section className={`space-y-5 rounded-xl border p-5 ${bgSurface}`}>
              <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
                <h2 className="text-base font-bold">
                  HydroRunoff-Lab — Engineering Calculation Audit Sheet (Scenario {activeScenario})
                </h2>
                <p className={`text-xs ${textMuted}`}>
                  NRCS TR-55 SCS-CN &amp; Dimensionless Unit Hydrograph (SI Units) · Click PDF
                  Report above for full multi-page A4 export
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 font-mono-num text-xs md:grid-cols-2">
                <div className={`rounded-lg border p-3.5 ${bgSubtle}`}>
                  <p className="font-sans text-[11px] font-semibold uppercase text-blue-700 dark:text-blue-400">
                    1. Potential Maximum Retention (S)
                  </p>
                  <p className="mt-1">S = (25400 / CN) − 254</p>
                  <p className={textMuted}>
                    S = (25400 / {activeRes.effectiveCN}) − 254 ={' '}
                    <strong>{activeRes.retentionSMm} mm</strong>
                  </p>
                </div>
                <div className={`rounded-lg border p-3.5 ${bgSubtle}`}>
                  <p className="font-sans text-[11px] font-semibold uppercase text-blue-700 dark:text-blue-400">
                    2. Initial Abstraction (Ia)
                  </p>
                  <p className="mt-1">Ia = λ · S</p>
                  <p className={textMuted}>
                    Ia = {currentInput.lambdaIa} × {activeRes.retentionSMm} ={' '}
                    <strong>{activeRes.initialAbstractionMm} mm</strong>
                  </p>
                </div>
                <div className={`rounded-lg border p-3.5 ${bgSubtle}`}>
                  <p className="font-sans text-[11px] font-semibold uppercase text-blue-700 dark:text-blue-400">
                    3. SCS Direct Runoff Depth (Q)
                  </p>
                  <p className="mt-1">Q = (P − Ia)² / (P − Ia + S)</p>
                  <p className={textMuted}>
                    Q = ({currentInput.totalRainfallMm} − {activeRes.initialAbstractionMm})² / (
                    {currentInput.totalRainfallMm} − {activeRes.initialAbstractionMm} +{' '}
                    {activeRes.retentionSMm}) = <strong>{activeRes.totalRunoffDepthMm} mm</strong>
                  </p>
                </div>
                <div className={`rounded-lg border p-3.5 ${bgSubtle}`}>
                  <p className="font-sans text-[11px] font-semibold uppercase text-amber-600 dark:text-amber-400">
                    4. Rational Method Check (SI)
                  </p>
                  <p className="mt-1">Qp = (C · i · A) / 3.6</p>
                  <p className={textMuted}>
                    Qp = ({currentInput.rationalC} × {activeRes.rationalIntensityMmHr} ×{' '}
                    {currentInput.watershedAreaKm2}) / 3.6 ={' '}
                    <strong>{activeRes.rationalPeakDischargeM3s} m³/s</strong>
                  </p>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left font-mono-num text-xs">
                  <thead className={`sticky top-0 border-b ${bgSubtle}`}>
                    <tr>
                      <th className="px-3 py-2">t (hr)</th>
                      <th className="px-3 py-2">ΔP (mm)</th>
                      <th className="px-3 py-2">ΔQ (mm)</th>
                      <th className="px-3 py-2">Direct Q (m³/s)</th>
                      <th className="px-3 py-2">Total Q (m³/s)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {activeRes.series.map((pt) => (
                      <tr key={pt.timeHr}>
                        <td className="px-3 py-1.5">{pt.timeHr.toFixed(2)}</td>
                        <td className="px-3 py-1.5">{pt.incrementalRainMm.toFixed(2)}</td>
                        <td className="px-3 py-1.5">{pt.incrementalExcessMm.toFixed(2)}</td>
                        <td className="px-3 py-1.5">{pt.directRunoffM3s.toFixed(3)}</td>
                        <td className="px-3 py-1.5 font-semibold">
                          {pt.totalDischargeM3s.toFixed(3)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}