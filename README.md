<div align="center">

# HydroRunoff-Lab

**Enterprise-grade NRCS TR-55 SCS-CN Rainfall-Runoff, Dimensionless Unit Hydrograph & Rational Method Workbench (SI Units).**

<p align="center">
  <a href="https://apurv-bharadiya.github.io/HydroRunoff-Lab/"><img src="https://img.shields.io/static/v1?label=Live%20App&message=Launch%20Workbench&color=1d4ed8" alt="Live App" /></a>
  <a href="https://github.com/Apurv-Bharadiya/HydroRunoff-Lab/actions/workflows/deploy.yml"><img src="https://github.com/Apurv-Bharadiya/HydroRunoff-Lab/actions/workflows/deploy.yml/badge.svg" alt="CI/CD Deploy" /></a>
  <a href="https://github.com/Apurv-Bharadiya/HydroRunoff-Lab/blob/main/LICENSE"><img src="https://img.shields.io/static/v1?label=License&message=MIT&color=blue" alt="MIT License" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/static/v1?label=TypeScript&message=React%20%2B%20Vitest&color=3178C6" alt="TypeScript + React + Vitest" /></a>
  <a href="https://doi.org/10.5281/zenodo.24987478"><img src="https://zenodo.org/badge/github/1489042168.svg" alt="DOI"></a>

</p>

**[Launch Live Workbench](https://apurv-bharadiya.github.io/HydroRunoff-Lab/)** · [Engineering Capabilities](#engineering-capabilities) · [Governing Equations](#governing-equations-si-units) · [Quick Start](#quick-start) · [Citation](#citation)

</div>

## Overview

**HydroRunoff-Lab** is a browser-based hydrological modeling workbench built for water resources engineers, stormwater designers, and students. It pairs a **unit-tested TypeScript hydrology kernel** with a precision **Light / CAD Dark** engineering interface—enabling real-time rainfall-runoff simulation, urbanization impact analysis, and publication-ready reporting with zero backend setup.

## Engineering Capabilities

- **HEC-HMS-Style Synchronized Plots:** Combined inverted design-storm hyetograph (total vs. effective excess rainfall) synchronized with direct and total runoff hydrographs.
- **NRCS TR-55 Weighted Composite CN Builder:** Combine multiple urban, residential, agricultural, and natural parcels across Hydrologic Soil Groups (**HSG A–D**) to compute area-weighted $CN_{II}$ and Rational $C$.
- **Antecedent Moisture & Storm Controls:** Supports **AMC I / II / III** (Chow et al., 1988), adjustable initial abstraction ratio ($\lambda = 0.20$ standard or $0.05$ urban), and **Alternating Block** vs. **Uniform** storm hyetographs.
- **Pre- vs. Post-Development Comparison:** Overlay **Scenario A (Baseline)** and **Scenario B (Proposed Urbanization)** to quantify $\Delta Q_p$, $\Delta T_p$, and incremental runoff volume for detention sizing.
- **Rational Method Cross-Check:** Live SI Rational Method peak-discharge reference line ($Q_p = C \cdot i \cdot A / 3.6$) plotted directly on the hydrograph.
- **Publication-Grade Exports:**
  - **2× Retina PNG Figure** (1800×1050 white-background engineering chart)
  - **RFC-4180 CSV** with complete input-parameter metadata header
  - **Multi-Page A4 PDF Engineering Report** (KPIs, all 6 substituted equations, embedded chart, Scenario A/B comparison, and full hydrograph ordinate table)

## Governing Equations (SI Units)

- **Potential Maximum Retention:** $S = \frac{25400}{CN_{\text{eff}}} - 254 \text{ (mm)}$
- **Initial Abstraction:** $I_a = \lambda S \text{ (mm)}$
- **Cumulative Direct Runoff:** $Q = \frac{(P - I_a)^2}{P - I_a + S} \text{ for } P > I_a$
- **NRCS Unit Hydrograph Peak (per mm excess):** $q_p = \frac{0.208 \cdot A}{T_p} \text{ (m}^3\text{/s/mm)}$, where $T_p = \frac{\Delta t}{2} + 0.6 T_c$
- **Rational Method:** $Q_{p,\text{rat}} = \frac{C \cdot i \cdot A}{3.6} \text{ (m}^3\text{/s)}$

## Quick Start

```bash
git clone [https://github.com/Apurv-Bharadiya/HydroRunoff-Lab.git](https://github.com/Apurv-Bharadiya/HydroRunoff-Lab.git)
cd HydroRunoff-Lab
npm install

# Run automated hydrology engine unit tests
npx vitest run

# Launch local development server
npm run dev
```

## Citation

Click **"Cite this repository"** in the right sidebar or use `CITATION.cff`.

## Author & License

Built by **Apurv Bharadiya** (M.E. Water Resources Engineering, L.D. College of Engineering, Ahmedabad) — **[ORCID](https://orcid.org/0009-0009-1556-0899)** · **[Google Scholar](https://scholar.google.com/citations?hl=en&user=_5eaeHAAAAAJ)** · **[LinkedIn](https://www.linkedin.com/in/apurv-bharadiya)**.  
Released under the MIT License.
