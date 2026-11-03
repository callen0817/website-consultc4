/**
 * "Also useful for this project" — professional, scope-based suggestions.
 * Never framed as an upgrade, never pushed.
 */
import { squareFeet, type Deliverable, type ProjectInput } from "@/lib/captureRecommendation";

export interface Suggestion {
  id: Deliverable;
  label: string;
  why: string;
}

export function crossSell(input: ProjectInput): Suggestion[] {
  const d = input.deliverables;
  const sf = squareFeet(input);
  const out: Suggestion[] = [];
  const has = (k: Deliverable) => d.includes(k);
  const push = (s: Suggestion) => {
    if (!has(s.id) && !out.some((x) => x.id === s.id)) out.push(s);
  };

  if (has("virtual-tour")) {
    push({ id: "point-cloud", label: "LiDAR scan", why: "Do you need measured data? A LiDAR scan adds accurate geometry to the tour." });
  }
  if (has("point-cloud")) {
    push({ id: "virtual-tour", label: "Virtual tour", why: "Captured alongside the LiDAR scan for a visual walkthrough." });
    push({ id: "3d-model", label: "Revit model", why: "The same capture can be modeled into BIM." });
    push({ id: "cad-floor-plans", label: "CAD floor plans", why: "2D plans come from the same point cloud." });
  }
  if (has("3d-model")) {
    push({ id: "cad-floor-plans", label: "CAD floor plans", why: "Plans and sections from the same model." });
  }
  if (has("virtual-tour")) {
    push({ id: "cad-floor-plans", label: "CAD floor plans", why: "Measured plans alongside the tour." });
  }
  if (has("cad-floor-plans") || has("3d-model")) {
    push({ id: "virtual-tour", label: "Virtual tour", why: "A visual record for anyone not on site." });
  }
  if (input.projectType === "facade" || input.projectType === "commercial") {
    push({ id: "drone-mapping", label: "Aerial capture", why: "Roof and upper facade covered from the air." });
  }
  if (input.projectType === "roof" || input.projectType === "site") {
    push({ id: "existing-conditions", label: "Ground LiDAR pass", why: "Measured detail where aerial data thins out." });
  }
  if (sf != null && sf >= 25000 && !has("insurance-record")) {
    push({ id: "progress-documentation", label: "Site progress photography", why: "Dated records across a long programme." });
  }

  return out.slice(0, 3);
}
