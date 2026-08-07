import heroPointcloud from "@/assets/hero-pointcloud.jpg";
import showcaseBim from "@/assets/showcase-bim.jpg";
import showcaseDrone from "@/assets/showcase-drone.jpg";
import showcaseLidar from "@/assets/showcase-lidar.jpg";
import serviceBimModel from "@/assets/service-bim-model.jpg";
import serviceDocumentation from "@/assets/service-documentation.jpg";

export type Capability = {
  slug: string;
  code: string;
  name: string;
  short: string;
  statement: string;
  modules: string[];
  technology: { label: string; value: string }[];
  platforms: string[];
  workflow: { step: string; detail: string }[];
  deliverables: string[];
  deployments: string[];
  image: string;
  alt: string;
};

export const capabilities: Capability[] = [
  {
    slug: "reality-capture",
    code: "C4.01",
    name: "Reality Capture",
    short:
      "Capture existing conditions with precision using advanced spatial technologies.",
    statement: "Turning physical environments into measurable digital data.",
    modules: [
      "LiDAR scanning",
      "Photogrammetry",
      "Existing condition documentation",
      "Point cloud processing",
      "Scan-to-BIM",
    ],
    technology: [
      { label: "Instrumentation", value: "Terrestrial, mobile, and SLAM LiDAR" },
      { label: "Aerial", value: "UAV photogrammetry and orthomosaic capture" },
      { label: "Registration", value: "Survey-controlled, cloud-to-cloud verified" },
      { label: "Tolerance", value: "Documented per deliverable, 2–6 mm typical" },
    ],
    platforms: ["Leica", "Matterport", "NavVis", "Cyclone / RegisterZ60", "ReCap Pro", "Agisoft"],
    workflow: [
      { step: "Control", detail: "Survey control network established before capture." },
      { step: "Capture", detail: "Phased scanning sequenced around site access and occupancy." },
      { step: "Registration", detail: "Registered, QA-reported point cloud with residual reporting." },
      { step: "Extraction", detail: "Geometry, sections, and asset data extracted to spec." },
    ],
    deliverables: [
      "Registered point clouds (RCP / E57 / LAS)",
      "Panoramic and Matterport walkthroughs",
      "Measured 2D existing conditions sets",
      "Scan-to-BIM models with declared LOD",
      "Registration QA and accuracy report",
    ],
    deployments: ["740 Park Avenue", "Woolworth Mansion", "Qatar National Theater"],
    image: heroPointcloud,
    alt: "Registered LiDAR point cloud of a building interior",
  },
  {
    slug: "bim-intelligence",
    code: "C4.02",
    name: "BIM Intelligence",
    short: "Enterprise BIM systems designed for complex construction environments.",
    statement: "Transforming models from drawings into operational data.",
    modules: [
      "BIM standards",
      "BIM execution plans",
      "Model coordination",
      "Revit workflows",
      "Autodesk Construction Cloud",
      "Automation",
    ],
    technology: [
      { label: "Authoring", value: "Revit, Civil 3D, AutoCAD" },
      { label: "Coordination", value: "Navisworks, ACC Model Coordination" },
      { label: "Data", value: "Parameter schemas, classification, COBie mapping" },
      { label: "Automation", value: "Dynamo, Revit API, Python scripting" },
    ],
    platforms: ["Revit", "Navisworks", "Autodesk Construction Cloud", "BIM Track", "Dynamo", "Power BI"],
    workflow: [
      { step: "Define", detail: "BEP, LOD matrix, naming, and data requirements set with the team." },
      { step: "Configure", detail: "Templates, families, ACC folder and permission structure deployed." },
      { step: "Operate", detail: "Coordination cadence run with tracked issues and accountability." },
      { step: "Report", detail: "Model health and issue metrics surfaced to project leadership." },
    ],
    deliverables: [
      "BIM execution plan and standards library",
      "Configured Revit templates and content",
      "ACC environment configuration",
      "Clash matrices and coordination issue logs",
      "Model health dashboards",
    ],
    deployments: ["Manhattan West", "740 Park Avenue"],
    image: showcaseBim,
    alt: "Federated BIM model with coordinated structural and mechanical systems",
  },
  {
    slug: "digital-twins",
    code: "C4.03",
    name: "Digital Twins",
    short: "Connecting physical assets with intelligent digital environments.",
    statement: "Creating living digital representations of the built environment.",
    modules: [
      "Digital twin creation",
      "Virtual environments",
      "Asset documentation",
      "Spatial visualization",
    ],
    technology: [
      { label: "Base geometry", value: "Reality capture aligned to project coordinates" },
      { label: "Asset data", value: "Structured attributes tied to spaces and systems" },
      { label: "Delivery", value: "Web-based spatial environments, no local install" },
      { label: "Maintenance", value: "Scheduled recapture and version control" },
    ],
    platforms: ["Matterport", "Autodesk Tandem", "Unreal Engine", "Cesium", "ACC"],
    workflow: [
      { step: "Baseline", detail: "As-built capture registered to a single spatial reference." },
      { step: "Structure", detail: "Assets, spaces, and systems classified and attributed." },
      { step: "Connect", detail: "Twin linked to O&M, asset, or facility systems of record." },
      { step: "Sustain", detail: "Update cycles keep the record trustworthy over time." },
    ],
    deliverables: [
      "Navigable digital twin environment",
      "Asset register with spatial linkage",
      "Space and systems documentation",
      "Recapture and update protocol",
    ],
    deployments: ["Woolworth Mansion", "Qatar National Theater"],
    image: serviceBimModel,
    alt: "Digital twin environment of a coordinated building model",
  },
  {
    slug: "construction-automation",
    code: "C4.04",
    name: "Construction Automation",
    short: "Reducing manual workflows through technology and automation.",
    statement: "Engineering smarter construction workflows.",
    modules: [
      "Workflow automation",
      "Data pipelines",
      "AI integration",
      "Process optimization",
    ],
    technology: [
      { label: "Scripting", value: "Python, Dynamo, Revit and Forge APIs" },
      { label: "Pipelines", value: "Automated model, cost, and field data extraction" },
      { label: "Analytics", value: "Power BI dashboards on live project data" },
      { label: "AI", value: "Document, drawing, and scan-derived data extraction" },
    ],
    platforms: ["Autodesk Platform Services", "Power BI", "Python", "Make / Zapier", "SQL"],
    workflow: [
      { step: "Map", detail: "Current workflow measured — hand-offs, rework, and cycle time." },
      { step: "Automate", detail: "Repetitive steps replaced with scripted or API-driven processes." },
      { step: "Pipe", detail: "Project data routed into one reporting layer." },
      { step: "Verify", detail: "Time saved and error rate tracked after deployment." },
    ],
    deliverables: [
      "Automation scripts and tooling",
      "Data pipeline documentation",
      "Live project dashboards",
      "Before / after workflow metrics",
    ],
    deployments: ["Manhattan West", "Enterprise BIM programs"],
    image: serviceDocumentation,
    alt: "Construction data documentation and drawing extraction",
  },
  {
    slug: "technology-strategy",
    code: "C4.05",
    name: "Technology Strategy",
    short:
      "Helping organizations identify, implement, and scale construction technology.",
    statement: "Deciding what to deploy, in what order, and why.",
    modules: [
      "Technology assessments",
      "Implementation planning",
      "Vendor evaluation",
      "Digital transformation",
    ],
    technology: [
      { label: "Assessment", value: "Capability baseline against project pipeline" },
      { label: "Selection", value: "Structured vendor scoring and pilot design" },
      { label: "Rollout", value: "Phased deployment with adoption measurement" },
      { label: "Governance", value: "Standards that survive staff turnover" },
    ],
    platforms: ["Autodesk", "Procore", "Bentley", "Trimble", "Matterport", "Leica"],
    workflow: [
      { step: "Baseline", detail: "Current tools, data, and workflow gaps documented." },
      { step: "Roadmap", detail: "Sequenced deployment plan tied to project milestones." },
      { step: "Pilot", detail: "Controlled pilot with defined success criteria." },
      { step: "Scale", detail: "Rollout, training, and governance handed to internal owners." },
    ],
    deliverables: [
      "Technology assessment report",
      "Implementation roadmap and budget",
      "Vendor evaluation matrix",
      "Training and governance documentation",
    ],
    deployments: ["Enterprise BIM programs", "Government facility programs"],
    image: showcaseLidar,
    alt: "Reality capture technology deployed on an active project",
  },
];

export const droneImage = showcaseDrone;

export const getCapability = (slug?: string) =>
  capabilities.find((c) => c.slug === slug);
