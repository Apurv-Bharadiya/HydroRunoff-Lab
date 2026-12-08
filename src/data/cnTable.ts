export type SoilGroup = 'A' | 'B' | 'C' | 'D';

export interface LandUseEntry {
  id: string;
  category: 'Urban' | 'Residential' | 'Agricultural' | 'Natural';
  label: string;
  imperviousPct: number;
  rationalC: number;
  cn: Record<SoilGroup, number>;
}

/**
 * Standard NRCS TR-55 Runoff Curve Numbers (AMC II) & Typical Rational C Values
 */
export const TR55_LAND_USES: LandUseEntry[] = [
  {
    id: 'commercial',
    category: 'Urban',
    label: 'Commercial & Business Districts (85% impervious)',
    imperviousPct: 85,
    rationalC: 0.85,
    cn: { A: 89, B: 92, C: 94, D: 95 },
  },
  {
    id: 'industrial',
    category: 'Urban',
    label: 'Industrial Zones (72% impervious)',
    imperviousPct: 72,
    rationalC: 0.75,
    cn: { A: 81, B: 88, C: 91, D: 93 },
  },
  {
    id: 'paved_roads',
    category: 'Urban',
    label: 'Paved Parking Lots, Roofs & Driveways',
    imperviousPct: 98,
    rationalC: 0.92,
    cn: { A: 98, B: 98, C: 98, D: 98 },
  },
  {
    id: 'res_high',
    category: 'Residential',
    label: 'High-Density Residential (1/8 acre, 65% imp.)',
    imperviousPct: 65,
    rationalC: 0.68,
    cn: { A: 77, B: 85, C: 90, D: 92 },
  },
  {
    id: 'res_med',
    category: 'Residential',
    label: 'Medium-Density Residential (1/4 acre, 38% imp.)',
    imperviousPct: 38,
    rationalC: 0.50,
    cn: { A: 61, B: 75, C: 83, D: 87 },
  },
  {
    id: 'res_low',
    category: 'Residential',
    label: 'Low-Density Residential (1 acre, 20% imp.)',
    imperviousPct: 20,
    rationalC: 0.35,
    cn: { A: 51, B: 68, C: 79, D: 84 },
  },
  {
    id: 'open_good',
    category: 'Natural',
    label: 'Urban Open Space / Parks (Good grass >75%)',
    imperviousPct: 5,
    rationalC: 0.22,
    cn: { A: 39, B: 61, C: 74, D: 80 },
  },
  {
    id: 'agri_row',
    category: 'Agricultural',
    label: 'Cultivated Row Crops (Straight row, Good)',
    imperviousPct: 2,
    rationalC: 0.35,
    cn: { A: 67, B: 78, C: 85, D: 89 },
  },
  {
    id: 'forest_good',
    category: 'Natural',
    label: 'Woods / Forest Cover (Good hydrologic condition)',
    imperviousPct: 0,
    rationalC: 0.15,
    cn: { A: 30, B: 55, C: 70, D: 77 },
  },
];