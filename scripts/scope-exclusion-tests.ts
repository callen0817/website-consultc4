/**
 * Deterministic scope-exclusion tests — runs offline, no network, no writes.
 *
 *   bun scripts/scope-exclusion-tests.ts
 */
import { classifyPermit, scopeExclusion } from "../supabase/functions/_shared/permit-classify.ts";

let failures = 0;

function expectExcluded(name: string, input: Parameters<typeof classifyPermit>[0]) {
  const c = classifyPermit(input);
  if (c.relevance !== "NOT_RELEVANT" || !c.exclusion) {
    failures++;
    console.log(`FAIL (should be excluded): ${name} → ${c.relevance} ${c.exclusion ?? "no exclusion"} :: ${c.reasons.join(" | ")}`);
  } else {
    console.log(`PASS excluded: ${name} → ${c.exclusion}`);
  }
}

function expectKept(name: string, input: Parameters<typeof classifyPermit>[0], minRelevance: "HIGH" | "MEDIUM" | "LOW") {
  const c = classifyPermit(input);
  const rank: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1, NOT_RELEVANT: 0 };
  if (rank[c.relevance] < rank[minRelevance]) {
    failures++;
    console.log(`FAIL (should be kept): ${name} → ${c.relevance} ${c.exclusion ?? ""} :: ${c.reasons.join(" | ")}`);
  } else {
    console.log(`PASS kept: ${name} → ${c.relevance}`);
  }
}

// Roofing-only is excluded, regardless of size.
expectExcluded("roof replacement only", { description: "Roof replacement: tear off existing shingles, install new TPO membrane.", permitType: "A2" });
expectExcluded("large roof job stays excluded", { description: "Roof replacement, 20,000 sq ft warehouse.", permitType: "A2", squareFeet: 20000 });
expectExcluded("reroof", { description: "Reroof of existing commercial building.", permitType: "A2" });

// Windows-only, doors-only, trusses, elevator, fire protection.
expectExcluded("window replacement", { description: "Window replacement throughout building.", permitType: "A2" });
expectExcluded("interior door replacement", { description: "Interior door replacement and hardware.", permitType: "A2" });
expectExcluded("glazing only", { description: "Replace exterior glazing.", permitType: "A2" });
expectExcluded("elevator modernization", { description: "Elevator modernization, cab and controller.", permitType: "A2" });
expectExcluded("escalator work", { description: "Escalator maintenance and repair.", permitType: "A2" });
expectExcluded("fire alarm upgrade", { description: "Fire alarm system upgrade.", permitType: "A2" });
expectExcluded("fireproofing only", { description: "Spray-applied fireproofing of existing structure.", permitType: "A2" });
expectExcluded("new roof trusses", { description: "Supply and install new wood roof trusses.", permitType: "A2" });
expectExcluded("foundation repair only", { description: "Foundation repair and underpinning.", permitType: "A2" });
expectExcluded("door + window combo", { description: "Replace doors and windows, no other work.", permitType: "A2" });

expectKept("explicit LiDAR for MEP", { description: "LiDAR survey of mechanical rooms", permitType: "MH" }, "HIGH");
expectKept("glass facade scan", { description: "Laser scanning of glass facade", permitType: "A2" }, "HIGH");

// Larger-scope wording retains the record.
expectKept("renovation mentioning roof", { description: "Full interior renovation including roof replacement and new windows.", permitType: "A2", squareFeet: 8000 }, "HIGH");
expectKept("renovation mentioning doors", { description: "Alteration of retail unit: new partitions, finishes, doors.", permitType: "A1" }, "MEDIUM");
expectKept("ordinary renovation", { description: "Interior alteration of office floor, new partitions and finishes.", permitType: "A2" }, "MEDIUM");
expectKept("new building", { description: "New building — 6-story mixed-use structure.", permitType: "NB", squareFeet: 12000 }, "LOW");

console.log(failures === 0 ? `\nAll scope-exclusion tests passed.` : `\n${failures} test(s) failed.`);
if (failures > 0) process.exit(1);
