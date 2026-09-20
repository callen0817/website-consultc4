import projectFisherIsland from "@/assets/project-fisher-island.jpg";
import projectWoodwardCamp from "@/assets/project-woodward-camp.jpg";
import projectHospitalMep from "@/assets/project-hospital-mep.jpg";
import projectBelAirBayClub from "@/assets/project-bel-air-bay-club.jpg";

export type Deployment = {
  id: string;
  sector: string;
  name: string;
  subtitle?: string;
  challenge?: string;
  stack?: string;
  modules: string[];
  outcome?: string;
  image?: string;
  alt?: string;
  clients?: { name: string; domain: string }[];
};

export const deployments: Deployment[] = [
  {
    id: "DPL.01",
    sector: "Luxury Residential",
    name: "Fisher Island",
    subtitle: "Luxury residential digital documentation",
    challenge:
      "Complex existing conditions in a landmark cooperative with no reliable drawing set and millwork tolerances that left no room for assumption.",
    stack: "Terrestrial LiDAR + Scan-to-BIM + Revit documentation",
    modules: ["Reality Capture", "BIM Intelligence"],
    outcome:
      "Measured model accurate to the millwork; plans, sections, and elevations used directly for approvals and fabrication.",
    image: projectFisherIsland,
    alt: "Aerial view of a luxury island residential development",
  },
  {
    id: "DPL.02",
    sector: "Mixed-Use Entertainment Facilities",
    name: "Woodward Camp",
    subtitle: "Campus-scale capture and federated model",
    challenge:
      "Creating a massive model for an extreme sports park spanning two multi-acre campuses with multiple mixed-use and residential buildings along with outdoor sports facilities, separated by a quarter-mile road.",
    stack: "LiDAR + photogrammetry + Matterport twin",
    modules: ["Reality Capture", "Digital Twins"],
    outcome:
      "Archival measured record and navigable spatial twin supporting preservation review and restoration planning.",
    image: projectWoodwardCamp,
    alt: "Outdoor extreme sports park campus with skate bowls and lodge buildings",
  },
  {
    id: "DPL.03",
    sector: "Commercial",
    name: "Bel Air Bay Club",
    subtitle: "Enterprise BIM coordination and data pipeline",
    challenge:
      "Large-scale commercial development with multi-trade coordination and inconsistent model data across contributors.",
    stack: "Navisworks + Autodesk Construction Cloud + Power BI reporting",
    modules: ["BIM Intelligence", "Construction Automation"],
    outcome:
      "Standardized federated model process with tracked issues and leadership dashboards on live model health.",
    image: projectBelAirBayClub,
    alt: "Oceanfront private club building on the California coastline",
  },
  {
    id: "DPL.04",
    sector: "Healthcare",
    name: "Shattuck Hospital",
    subtitle: "Above-ceiling conditions in occupied clinical space",
    challenge:
      "Renovation planning required accurate above-ceiling MEP conditions with minimal disruption to clinical operations.",
    stack: "Phased LiDAR + MEP scan-to-BIM + coordination support",
    modules: ["Reality Capture", "BIM Intelligence"],
    outcome:
      "Existing-conditions MEP model that let engineers route new systems without exploratory demolition.",
    image: projectHospitalMep,
    alt: "Above-ceiling MEP conditions in a hospital corridor",
  },
  {
    id: "DPL.05",
    sector: "Retail",
    name: "Various",
    modules: ["Reality Capture", "BIM Intelligence"],
    clients: [
      { name: "Gap", domain: "gap.com" },
      { name: "Williams Sonoma", domain: "williams-sonoma.com" },
      { name: "Amazon", domain: "amazon.com" },
      { name: "Sephora", domain: "sephora.com" },
      { name: "RH", domain: "rh.com" },
      { name: "TD Bank", domain: "td.com" },
    ],
  },
];
