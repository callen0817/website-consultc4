/**
 * C4 pricing engine unit tests — run with: bun scripts/pricing-tests.ts
 * These call the shared pricing functions directly. No scenario-specific
 * hard-coding is permitted in src/lib/estimate.ts.
 */
import { buildEstimate } from "../src/lib/estimate";
import { acres, recommendCapture, squareFeet, type ProjectInput } from "../src/lib/captureRecommendation";
import { computeInternalEconomics } from "../supabase/functions/_shared/internal-economics";
import type { EstimateResult } from "../src/lib/estimate";

/** Internal economics live server-side; tests exercise that module directly. */
const internalOf = (input: ProjectInput, e: EstimateResult) =>
  computeInternalEconomics({
    mode: e.mode,
    market: e.market,
    techPresent: e.techPresent,
    sf: squareFeet(input),
    acres: acres(input),
    sizeUnit: input.sizeUnit,
    production: e.production,
    low: e.low,
    high: e.high,
  });

const base: ProjectInput = {
  projectType: "commercial",
  deliverables: [],
  sizeValue: null,
  sizeUnit: "sf",
  sizeUnknown: false,
  address: "",
  city: "",
  state: "",
  country: "USA",
  timeline: "30-days",
  targetDate: "",
  hasExistingData: "no",
  existingFormats: [],
};

const make = (p: Partial<ProjectInput>): ProjectInput => ({ ...base, ...p });

interface Case {
  name: string;
  input: ProjectInput;
  expectMode: string;
  expectCalculated: number;
  expectLow: number;
  expectHigh: number;
  expectTravel: number | null;
  expectEquipment?: string;
}

const cases: Case[] = [
  {
    name: "1 · Miami · LiDAR only · 1,000 SF",
    input: make({ city: "Miami", deliverables: ["point-cloud"], sizeValue: 1000 }),
    expectMode: "LIDAR_CAPTURE_SF",
    expectCalculated: 750,
    expectLow: 675,
    expectHigh: 900,
    expectTravel: 0,
  },
  {
    name: "2 · Miami · LiDAR only · 10,000 SF",
    input: make({ city: "Miami", deliverables: ["point-cloud"], sizeValue: 10000 }),
    expectMode: "LIDAR_CAPTURE_SF",
    expectCalculated: 3000,
    expectLow: 2700,
    expectHigh: 3600,
    expectTravel: 0,
  },
  {
    name: "3 · Atlanta · Matterport only · 8,000 SF",
    input: make({ city: "Atlanta", projectType: "interior", deliverables: ["virtual-tour"], sizeValue: 8000 }),
    expectMode: "MATTERPORT_CAPTURE_SF",
    expectCalculated: 2500,
    expectLow: 2250,
    expectHigh: 3000,
    expectTravel: 1000,
    expectEquipment: "matterport_pro3",
  },
  {
    name: "4 · Los Angeles · 18,000 SF · scan + Revit BIM · facade",
    input: make({ city: "Los Angeles", projectType: "facade", deliverables: ["3d-model"], sizeValue: 18000 }),
    expectMode: "SCAN_TO_BIM_SF",
    expectCalculated: 23000,
    expectLow: 20700,
    expectHigh: 27600,
    expectTravel: 1000,
    expectEquipment: "rtc360",
  },
  {
    name: "5 · Miami · 75,000 SF · scan + Revit BIM",
    input: make({ city: "Miami", deliverables: ["3d-model"], sizeValue: 75000 }),
    expectMode: "SCAN_TO_BIM_SF",
    expectCalculated: 94250,
    expectLow: 84825,
    expectHigh: 113100,
    expectTravel: 0,
    expectEquipment: "navvis_vlx",
  },
  {
    name: "6 · Existing E57 · 30,000 SF · BIM · no new capture",
    input: make({
      city: "Miami",
      deliverables: ["3d-model"],
      sizeValue: 30000,
      hasExistingData: "yes",
      existingFormats: ["e57"],
    }),
    expectMode: "EXISTING_SCAN_TO_BIM_SF",
    expectCalculated: 30000,
    expectLow: 27000,
    expectHigh: 36000,
    expectTravel: 0,
    expectEquipment: "existing_data",
  },
  {
    name: "7 · Houston · 12 acres · drone only",
    input: make({
      city: "Houston",
      projectType: "site",
      deliverables: ["drone-mapping"],
      sizeValue: 12,
      sizeUnit: "acres",
    }),
    expectMode: "DRONE_BASE",
    expectCalculated: 3200,
    expectLow: 2880,
    expectHigh: 3840,
    expectTravel: 1000,
    expectEquipment: "drone",
  },
  {
    name: "8 · Houston · 12 acres · walked/mobile landscape · no drone",
    input: make({
      city: "Houston",
      projectType: "site",
      deliverables: ["existing-conditions"],
      sizeValue: 12,
      sizeUnit: "acres",
    }),
    expectMode: "LANDSCAPE_DAY_RATE",
    expectCalculated: 2700,
    expectLow: 2430,
    expectHigh: 3240,
    expectTravel: 1000,
  },
  {
    name: "9 · Houston · 30 acres · walked/mobile landscape · no drone",
    input: make({
      city: "Houston",
      projectType: "site",
      deliverables: ["existing-conditions"],
      sizeValue: 30,
      sizeUnit: "acres",
    }),
    expectMode: "LANDSCAPE_DAY_RATE",
    expectCalculated: 4900,
    expectLow: 4410,
    expectHigh: 5880,
    expectTravel: 1000,
  },
  {
    name: "10 · Miami · 40,000 SF · new scan · BIM + CAD",
    input: make({ city: "Miami", deliverables: ["3d-model", "cad-floor-plans"], sizeValue: 40000 }),
    expectMode: "SCAN_TO_BIM_SF",
    expectCalculated: 51500,
    expectLow: 46350,
    expectHigh: 61800,
    expectTravel: 0,
    expectEquipment: "navvis_vlx",
  },
];

let failures = 0;
const rows: string[][] = [];

for (const c of cases) {
  const reco = recommendCapture(c.input);
  const e = buildEstimate(c.input, reco);
  const checks = [
    e.mode === c.expectMode,
    Math.round(e.calculated) === c.expectCalculated,
    e.low === c.expectLow,
    e.high === c.expectHigh,
    (internalOf(c.input, e).travelCost ?? null) === c.expectTravel,
    c.expectEquipment ? reco.equipmentSlug === c.expectEquipment : true,
  ];
  const pass = checks.every(Boolean);
  if (!pass) {
    failures++;
    console.log(`FAIL ${c.name}`);
    console.log(`  mode ${e.mode} (want ${c.expectMode})`);
    console.log(`  calculated ${e.calculated} (want ${c.expectCalculated})`);
    console.log(`  range ${e.low}–${e.high} (want ${c.expectLow}–${c.expectHigh})`);
    console.log(`  travel ${internalOf(c.input, e).travelCost} (want ${c.expectTravel})`);
    console.log(`  equipment ${reco.equipmentSlug} (want ${c.expectEquipment ?? "any"})`);
  }
  rows.push([
    c.name,
    e.mode,
    e.formula,
    String(e.calculated),
    String(e.low),
    String(e.high),
    String(internalOf(c.input, e).travelCost),
    e.reviewFlags.length ? e.reviewFlags.map((f) => f.split(" — ")[0]).join("; ") : "none",
    reco.equipment,
    pass ? "PASS" : "FAIL",
  ]);
}

console.log("\n=== C4 PRICING ENGINE ===");
for (const r of rows) {
  console.log(
    [
      `TEST ${r[0]}`,
      `  mode:        ${r[1]}`,
      `  formula:     ${r[2]}`,
      `  calculated:  $${Number(r[3]).toLocaleString()}`,
      `  estimate:    $${Number(r[4]).toLocaleString()} – $${Number(r[5]).toLocaleString()}`,
      `  internal loc:$${r[6]}`,
      `  flags:       ${r[7]}`,
      `  recommended: ${r[8]}`,
      `  result:      ${r[9]}`,
    ].join("\n"),
  );
}
console.log(`\n${cases.length - failures}/${cases.length} passed`);
if (failures) process.exit(1);
