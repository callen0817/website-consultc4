/**
 * Campaign configuration. Every campaign landing page and its shortened
 * configurator are driven entirely by this data — there is one shared page
 * component, not eight hard-coded pages.
 *
 * `prefill` values are applied to the standard project input, so every campaign
 * flow produces the same standardized lead record as /v2/scan.
 */
import type { Deliverable, ProjectType } from "@/lib/captureRecommendation";

import scanToBim from "@/assets/campaign-scan-to-bim.jpg";
import lidar from "@/assets/campaign-lidar.jpg";
import matterport from "@/assets/campaign-matterport.jpg";
import drone from "@/assets/campaign-drone.jpg";
import existingConditions from "@/assets/campaign-existing-conditions.jpg";

export type ConfiguratorStep =
  | "returning"
  | "type"
  | "needs"
  | "crosssell"
  | "size"
  | "location"
  | "timeline"
  | "existing"
  | "formats"
  | "contact"
  | "plan";

export interface Campaign {
  slug: string;
  /** Stable id stored on the lead for attribution. */
  campaignId: string;
  eyebrow: string;
  headline: string;
  supporting: string;
  ctaLabel: string;
  /** One clear problem, one clear outcome. */
  problem: string;
  outcome: string;
  /** Three short supporting facts — no long-form filler. */
  points: string[];
  image: string;
  imageAlt: string;
  prefill: {
    projectType?: ProjectType;
    deliverables?: Deliverable[];
  };
  /** Questions the campaign already answers. */
  skip: ConfiguratorStep[];
  prefillNote: string;
}

export const CAMPAIGNS: Campaign[] = [
  {
    slug: "scan-to-bim",
    campaignId: "scan-to-bim",
    eyebrow: "Scan to BIM",
    headline: "Your building. Already modeled.",
    supporting: "We capture existing conditions and turn them into usable BIM.",
    ctaLabel: "Get My Estimate",
    problem: "No reliable model of the building you have to work in.",
    outcome: "A measured Revit model of what is actually there.",
    points: ["LiDAR capture on site", "Registered point cloud", "Revit model at LOD 300+"],
    image: scanToBim,
    imageAlt: "A building interior transitioning into a BIM wireframe model",
    prefill: { deliverables: ["3d-model", "existing-conditions"] },
    skip: ["needs"],
    prefillNote: "3D model · existing conditions",
  },
  {
    slug: "lidar",
    campaignId: "lidar",
    eyebrow: "LiDAR scanning",
    headline: "Measure the building once.",
    supporting: "Accurate reality capture for existing conditions, design, coordination and documentation.",
    ctaLabel: "Scan My Property",
    problem: "Measurements taken by hand, then taken again.",
    outcome: "One measured record every discipline can work from.",
    points: ["NavVis VLX, AV scanAR M & terrestrial LiDAR", "Registered, cleaned point cloud", "CAD, BIM or point cloud delivery"],
    image: lidar,
    imageAlt: "A dense LiDAR point cloud of a building interior",
    prefill: { deliverables: ["existing-conditions", "point-cloud"] },
    skip: ["needs"],
    prefillNote: "Existing conditions · point cloud",
  },
  {
    slug: "matterport",
    campaignId: "matterport",
    eyebrow: "Matterport",
    headline: "Put the property online.",
    supporting: "Capture a navigable digital record of the space.",
    ctaLabel: "Capture My Property",
    problem: "The space can only be understood in person.",
    outcome: "A navigable digital twin anyone can walk through.",
    points: ["Matterport Pro3 & NavVis VLX virtual tours", "Shareable navigable tour", "Record and insurance documentation"],
    image: matterport,
    imageAlt: "A bright minimal interior prepared for a virtual tour",
    prefill: { deliverables: ["virtual-tour", "insurance-record"] },
    skip: ["needs"],
    prefillNote: "Virtual tour · record documentation",
  },
  {
    slug: "drone",
    campaignId: "drone",
    eyebrow: "Aerial capture",
    headline: "See the entire site.",
    supporting: "Aerial capture for roofs, sites, mapping and existing conditions.",
    ctaLabel: "Map My Site",
    problem: "Roofs and large sites you cannot safely walk or measure.",
    outcome: "A measured aerial record of the whole site.",
    points: ["Drone photogrammetry", "Orthomosaic and site model", "Combined with ground LiDAR where needed"],
    image: drone,
    imageAlt: "A top-down aerial survey of a construction site",
    prefill: { projectType: "site", deliverables: ["drone-mapping"] },
    skip: ["needs", "type"],
    prefillNote: "Site · aerial mapping",
  },
  {
    slug: "existing-conditions",
    campaignId: "existing-conditions",
    eyebrow: "Existing conditions",
    headline: "Stop measuring existing buildings by hand.",
    supporting: "Capture the property and start designing from accurate existing conditions.",
    ctaLabel: "Build My Capture Plan",
    problem: "Design decisions made on drawings that no longer match reality.",
    outcome: "Accurate existing conditions to design from.",
    points: ["One site visit", "Measured CAD and BIM", "Verified against the point cloud"],
    image: existingConditions,
    imageAlt: "A building facade overlaid with measured CAD plans and elevations",
    prefill: { deliverables: ["existing-conditions", "cad-floor-plans"] },
    skip: ["needs"],
    prefillNote: "Existing conditions · CAD and floor plans",
  },
  {
    slug: "architects",
    campaignId: "architects",
    eyebrow: "For architects",
    headline: "Start with what is actually there.",
    supporting: "Reality capture, CAD and BIM for existing-condition design.",
    ctaLabel: "Get Existing Conditions",
    problem: "Existing-condition documentation eating the early design phase.",
    outcome: "A base model your team designs on top of.",
    points: ["Revit existing-conditions model", "DWG plans, sections, elevations", "LOD 300+ standard"],
    image: existingConditions,
    imageAlt: "Measured plans and elevations of an existing building",
    prefill: { deliverables: ["existing-conditions", "cad-floor-plans", "3d-model"] },
    skip: ["needs"],
    prefillNote: "Existing conditions · CAD · 3D model",
  },
  {
    slug: "contractors",
    campaignId: "contractors",
    eyebrow: "For contractors",
    headline: "Know the site before the work starts.",
    supporting: "Reality capture for coordination, documentation and progress.",
    ctaLabel: "Capture My Project",
    problem: "Field conditions discovered after the work is already in place.",
    outcome: "Verified conditions and dated progress records.",
    points: ["As-built verification", "Dated progress capture", "Coordination-ready deliverables"],
    image: lidar,
    imageAlt: "A point cloud capture of a building under construction",
    prefill: { deliverables: ["existing-conditions", "progress-documentation"] },
    skip: ["needs"],
    prefillNote: "Existing conditions · site progress photography",
  },
  {
    slug: "property",
    campaignId: "property",
    eyebrow: "For property owners",
    headline: "Turn your property into usable data.",
    supporting: "Capture once. Use it for design, documentation, operations and future projects.",
    ctaLabel: "Digitize My Property",
    problem: "No accurate digital record of the asset you own.",
    outcome: "A permanent digital record of the property.",
    points: ["Capture once, use repeatedly", "Navigable tour and measured data", "Insurance and record documentation"],
    image: matterport,
    imageAlt: "A premium property interior captured for a digital record",
    prefill: { deliverables: ["virtual-tour", "existing-conditions"] },
    skip: ["needs"],
    prefillNote: "Virtual tour · existing conditions",
  },
];

export const campaignBySlug = (slug?: string | null) =>
  CAMPAIGNS.find((c) => c.slug === slug) ?? null;
