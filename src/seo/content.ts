/**
 * SEO content registry — the single source of truth for every indexable public
 * page: its copy, title, meta description, canonical and sitemap inclusion.
 *
 * PURE DATA. No image or alias imports: vite.config.ts imports this file at
 * build time to generate sitemap.xml and per-route HTML heads.
 *
 * Content rules: only approved C4 facts. No invented projects, statistics,
 * turnaround times, certifications, reviews, offices or guarantees.
 */

export const SITE = "https://consultc4.com";
export const BRAND = "C4 Consulting";
export const LEGAL_NAME = "Creative Coordinated Construction Consulting LLC";
export const CONTENT_UPDATED = "2026-09-24";

export type ImageKey =
  | "interior" | "building" | "facade" | "roof" | "site" | "landscape" | "infrastructure" | "industrial"
  | "scanToBim" | "lidar" | "matterport" | "drone" | "existing" | "bimModel" | "documentation" | "pointcloud";

export interface Faq { q: string; a: string }

export interface ServiceContent {
  slug: string;
  path: string;
  kind: "service" | "remote";
  name: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  lede: string;
  what: string;
  when: string[];
  c4Does: string[];
  inputs: string[];
  deliverables: string[];
  accuracy?: string;
  projectTypes: string[];
  related: string[]; // paths
  work: string[]; // case-study slugs
  faqs: Faq[];
  image: ImageKey;
  imageAlt: string;
}

const ACCURACY =
  "Accuracy generally falls in the range of approximately 1/16\" to 1/4\", depending on the capture equipment, site conditions and the scope of the deliverable. C4 confirms the achievable tolerance during scoping — it is not a universal guarantee.";

const METHOD_NOTE =
  "You don't need to choose the scanner. C4 recommends the capture method — terrestrial LiDAR (such as the Leica RTC360), mobile mapping (such as the NavVis VLX or Hovermap), Matterport Pro3, or drone photogrammetry — based on the property's size, access, conditions and the deliverables you need.";

export const SERVICES: ServiceContent[] = [
  {
    slug: "scan-to-bim",
    path: "/services/scan-to-bim",
    kind: "service",
    name: "Scan-to-BIM",
    title: "Scan-to-BIM Services | Point Cloud to Revit | C4 Consulting",
    description:
      "C4 captures existing buildings on site and delivers measured Revit/BIM models, typically at LOD 300+ depending on scope. From laser scan to usable BIM.",
    eyebrow: "Scan-to-BIM",
    h1: "Scan-to-BIM services",
    lede: "From physical capture on site to a structured BIM model your design and construction teams can work in.",
    what:
      "Scan-to-BIM is the process of capturing an existing building with laser scanning, registering the scans into a single point cloud, and modeling the building's actual conditions as intelligent BIM elements — walls, floors, openings, structure and, where scoped, MEP systems. C4 handles the entire chain: capture, registration and modeling.",
    when: [
      "Renovation, adaptive reuse or tenant fit-out where existing drawings are missing or unreliable",
      "Design teams that need to start in Revit from measured conditions rather than assumptions",
      "Coordination of new systems into existing structure and above-ceiling space",
      "Owners building an accurate record model of a facility",
    ],
    c4Does: [
      "Scopes the building and recommends the capture method",
      "Captures the site with laser scanning and, where useful, supplementary imagery",
      "Registers and cleans the point cloud",
      "Models the existing conditions in Revit to the agreed level of development",
      "Delivers the model together with the registered point cloud",
    ],
    inputs: ["Site access for capture", "Floors, areas and systems in scope", "Required level of development", "Any existing drawings, for reference only"],
    deliverables: ["Revit (RVT) existing-conditions model", "Registered point cloud (E57 and/or ReCap formats)", "Plans, sections and elevations from the model where scoped"],
    accuracy: `C4 typically provides BIM to LOD 300+ depending on scope. ${ACCURACY}`,
    projectTypes: ["Luxury residential", "Healthcare and occupied facilities", "Commercial and retail", "Hospitality and clubs", "Campus and mixed-use"],
    related: ["/services/point-cloud-to-bim", "/services/3d-laser-scanning", "/services/existing-conditions", "/services/as-built-documentation", "/services/portfolio-capture"],
    work: ["fisher-island-luxury-residential-scan-to-bim", "shattuck-hospital-mep-scan-to-bim"],
    faqs: [
      { q: "What level of development do you model to?", a: "C4 typically provides BIM to LOD 300+ depending on scope. The level is agreed per project and can vary by element — for example architectural elements at one level and MEP at another." },
      { q: "How accurate is a Scan-to-BIM model?", a: ACCURACY },
      { q: "Do I need to pick the scanning equipment?", a: METHOD_NOTE },
      { q: "Can you model from scans I already have?", a: "Yes. If you already have usable, registered scan data, see Point Cloud to BIM — no new site visit is needed." },
    ],
    image: "scanToBim",
    imageAlt: "Building interior transitioning from laser scan into a BIM model",
  },
  {
    slug: "point-cloud-to-bim",
    path: "/services/point-cloud-to-bim",
    kind: "service",
    name: "Point Cloud to BIM",
    title: "Point Cloud to BIM Services | C4 Consulting",
    description:
      "Already have scan data? C4 models existing point clouds into Revit/BIM without a new site visit. E57 and ReCap RCP/RCS supported.",
    eyebrow: "Point Cloud to BIM",
    h1: "Point cloud to BIM",
    lede: "You already have the scan. C4 turns it into a usable BIM model — no new site capture required.",
    what:
      "Point cloud to BIM is the modeling half of Scan-to-BIM. When suitable point-cloud data already exists — captured by your team, a surveyor or another scanning provider — C4 models the existing conditions directly from that data.",
    when: [
      "A surveyor or scanning provider has delivered a point cloud but no model",
      "Your firm owns a scanner but not the modeling capacity",
      "A past scan of the building exists and still reflects current conditions",
      "Projects outside C4's physical capture markets",
    ],
    c4Does: [
      "Reviews the supplied data for coverage, registration quality and density",
      "Flags gaps before modeling begins, rather than guessing",
      "Models the conditions in Revit to the agreed level of development",
      "Returns the model with notes on any areas limited by the source data",
    ],
    inputs: ["Registered point cloud (E57, or Autodesk ReCap RCP/RCS)", "Scope: floors, areas, disciplines", "Required level of development", "Project coordinates or control, if applicable"],
    deliverables: ["Revit (RVT) existing-conditions model", "Data-review notes on coverage and limitations", "Plans, sections and elevations where scoped"],
    accuracy: "Model accuracy is bounded by the supplied data. C4 reviews the scan before committing to a level of development and notes any areas where coverage limits what can be modeled.",
    projectTypes: ["Architects and engineers with in-house scans", "Surveyors and scanning firms", "Owners with archived scan data", "Remote and international projects"],
    related: ["/remote-point-cloud-to-bim", "/services/scan-to-bim", "/services/point-cloud-to-cad", "/resources/e57-vs-rcp-vs-rcs"],
    work: ["shattuck-hospital-mep-scan-to-bim"],
    faqs: [
      { q: "Which file formats can you work from?", a: "Registered point clouds in E57, or Autodesk ReCap RCP/RCS projects. If your data is in another format, send a description first and C4 will confirm whether it can be used." },
      { q: "Does C4 need to visit the site?", a: "No. When the supplied data is usable, the work is entirely remote." },
      { q: "What if the scan has gaps?", a: "C4 reviews coverage before modeling and tells you where the data is incomplete. Gaps can be left as noted, filled from other references you provide, or rescanned." },
    ],
    image: "pointcloud",
    imageAlt: "Dense point cloud of a building ready for BIM modeling",
  },
  {
    slug: "point-cloud-to-cad",
    path: "/services/point-cloud-to-cad",
    kind: "service",
    name: "Point Cloud to CAD",
    title: "Point Cloud to CAD Drawings | Existing Conditions | C4 Consulting",
    description:
      "C4 produces 2D CAD existing-condition drawings — plans, sections, elevations — from usable point-cloud data. Scan supplied by you or captured by C4.",
    eyebrow: "Point Cloud to CAD",
    h1: "Point cloud to CAD",
    lede: "Measured 2D drawings — plans, sections and elevations — drawn from scan data rather than tape measures.",
    what:
      "Not every project needs a 3D model. Point cloud to CAD produces conventional 2D existing-condition drawings from a registered point cloud, for teams that design, permit or document in CAD.",
    when: [
      "Permit and approval sets that need measured existing plans",
      "Facade and elevation documentation",
      "Space planning, leasing and area documentation",
      "Teams whose workflow is 2D rather than BIM",
    ],
    c4Does: [
      "Works from your point cloud, or captures one on site",
      "Drafts plans, reflected ceiling plans, sections and elevations as scoped",
      "Follows your CAD standards and layer conventions where provided",
    ],
    inputs: ["Registered point cloud (E57, RCP/RCS) — or site access for C4 capture", "Drawing list and scale", "Your CAD standards, if any"],
    deliverables: ["DWG floor plans", "Sections and elevations", "Reflected ceiling plans where scoped", "PDF drawing set"],
    accuracy: ACCURACY,
    projectTypes: ["Architects and interior designers", "Retail and tenant fit-out", "Facade documentation", "Property and facility managers"],
    related: ["/remote-point-cloud-to-cad", "/services/point-cloud-to-bim", "/services/as-built-documentation", "/services/3d-laser-scanning"],
    work: ["fisher-island-luxury-residential-scan-to-bim"],
    faqs: [
      { q: "Can you draw from a scan I already have?", a: "Yes. Send registered E57 or ReCap RCP/RCS data and C4 drafts remotely — no site visit needed." },
      { q: "Can I get both CAD and BIM?", a: "Yes. CAD drawings can be produced alongside a BIM model when both are scoped." },
    ],
    image: "documentation",
    imageAlt: "Measured 2D existing-condition drawings produced from scan data",
  },
  {
    slug: "3d-laser-scanning",
    path: "/services/3d-laser-scanning",
    kind: "service",
    name: "3D Laser Scanning",
    title: "3D Laser Scanning Services | C4 Consulting",
    description:
      "3D laser scanning of buildings, interiors, facades and sites. C4 recommends the right capture method and delivers registered point clouds, CAD or BIM.",
    eyebrow: "3D laser scanning",
    h1: "3D laser scanning services",
    lede: "Measure the building once, accurately, and give every discipline the same record to work from.",
    what:
      "3D laser scanning records millions of measured points across a space to create a point cloud — a precise digital record of existing conditions. C4 uses terrestrial scanning for high-accuracy stationary capture and mobile mapping for speed across large areas.",
    when: [
      "Before design on any renovation, addition or fit-out",
      "Documenting complex geometry, millwork, structure or MEP",
      "Recording conditions before or during construction",
      "Large facilities where hand measurement is impractical",
    ],
    c4Does: [METHOD_NOTE, "Plans scan positions and coverage", "Captures, registers and cleans the data", "Delivers the point cloud, or carries it through to CAD or BIM"],
    inputs: ["Property address and approximate size", "Areas in scope and access constraints", "What the data will be used for"],
    deliverables: ["Registered point cloud (E57, ReCap RCP/RCS)", "CAD drawings or BIM model when scoped", "Imagery captured during scanning where available"],
    accuracy: ACCURACY,
    projectTypes: ["Commercial buildings", "Residential", "Healthcare", "Industrial facilities", "Historic structures"],
    related: ["/services/lidar-scanning", "/services/scan-to-bim", "/services/reality-capture", "/resources/how-accurate-is-3d-laser-scanning", "/services/progress-capture"],
    work: ["fisher-island-luxury-residential-scan-to-bim", "woodward-camp-campus-reality-capture", "shattuck-hospital-mep-scan-to-bim"],
    faqs: [
      { q: "How accurate is 3D laser scanning?", a: ACCURACY },
      { q: "Which scanner will you use?", a: METHOD_NOTE },
      { q: "How do I prepare for a scan?", a: "Provide access to every area in scope, clear obstructions where practical and tell C4 about occupied or restricted areas. See our preparation guide for detail." },
    ],
    image: "lidar",
    imageAlt: "Laser scan point cloud of a building interior",
  },
  {
    slug: "lidar-scanning",
    path: "/services/lidar-scanning",
    kind: "service",
    name: "LiDAR Scanning",
    title: "LiDAR Scanning Services for Buildings & Sites | C4 Consulting",
    description:
      "Terrestrial and mobile LiDAR scanning for existing conditions, design and coordination. C4 selects the method and delivers point cloud, CAD or BIM.",
    eyebrow: "LiDAR scanning",
    h1: "LiDAR scanning",
    lede: "Terrestrial and mobile LiDAR for buildings, interiors and sites — chosen to fit the project, not the other way around.",
    what:
      "LiDAR (light detection and ranging) measures distance with laser pulses. Terrestrial LiDAR scanners, such as the Leica RTC360, capture from fixed positions for high-accuracy detail. Mobile mapping systems, such as the NavVis VLX or Hovermap, capture while moving — faster across large floors, campuses and complex spaces.",
    when: [
      "Existing-conditions capture for design and renovation",
      "Large floor plates or campuses where speed matters",
      "Hard-to-reach, confined or high areas",
      "Coordination and clash checking against real conditions",
    ],
    c4Does: ["Compares terrestrial and mobile approaches for your site", "Combines methods where one alone isn't the best fit", "Registers all capture into one coordinated point cloud", "Delivers data or carries it through to CAD/BIM"],
    inputs: ["Site size and type", "Access, occupancy and safety constraints", "Target deliverables"],
    deliverables: ["Registered point cloud", "CAD or BIM on request", "Coverage notes"],
    accuracy: ACCURACY,
    projectTypes: ["Campus and mixed-use", "Industrial", "Healthcare", "Commercial"],
    related: ["/services/3d-laser-scanning", "/resources/terrestrial-lidar-vs-mobile-mapping", "/services/scan-to-bim", "/services/drone-photogrammetry"],
    work: ["woodward-camp-campus-reality-capture", "shattuck-hospital-mep-scan-to-bim"],
    faqs: [
      { q: "Terrestrial or mobile LiDAR — which is better?", a: "Neither in general. Terrestrial scanning favors precision and detail; mobile mapping favors speed and coverage. C4 recommends one or a combination based on the site and deliverables." },
      { q: "Is LiDAR the same as 3D laser scanning?", a: "In building documentation the terms are used largely interchangeably — both refer to laser-based measurement that produces a point cloud." },
    ],
    image: "interior",
    imageAlt: "Building interior captured with LiDAR scanning",
  },
  {
    slug: "reality-capture",
    path: "/services/reality-capture",
    kind: "service",
    name: "Reality Capture",
    title: "Reality Capture Services | LiDAR, Matterport, Drone | C4 Consulting",
    description:
      "Reality capture for buildings, sites and infrastructure: LiDAR, mobile mapping, Matterport and drone photogrammetry, delivered as data, CAD, BIM or tours.",
    eyebrow: "Reality capture",
    h1: "Reality capture",
    lede: "Every way of turning a physical place into accurate digital information — combined into one plan.",
    what:
      "Reality capture is C4's core discipline: the set of methods used to digitize existing conditions. It includes terrestrial and mobile LiDAR, Matterport, and drone photogrammetry. Most projects benefit from more than one, and C4 plans the combination.",
    when: ["You need to understand or document a space you can't easily measure", "Multiple teams need one shared record", "Interior, exterior and site all need to be captured together"],
    c4Does: [METHOD_NOTE, "Plans capture so interior, exterior and site data align", "Delivers the result in the format each team uses"],
    inputs: ["What you're capturing", "Why — the deliverable and who uses it", "Location and access"],
    deliverables: ["Point clouds", "BIM and CAD", "Matterport virtual tours", "Photogrammetry models and orthomosaics", "Floor plans"],
    projectTypes: ["Buildings and interiors", "Facades and roofs", "Sites and landscape", "Infrastructure", "Industrial facilities"],
    related: ["/services/3d-laser-scanning", "/services/matterport", "/services/drone-photogrammetry", "/services/scan-to-bim", "/services/progress-capture", "/services/portfolio-capture"],
    work: ["woodward-camp-campus-reality-capture", "fisher-island-luxury-residential-scan-to-bim"],
    faqs: [{ q: "Which capture method do I need?", a: METHOD_NOTE }],
    image: "building",
    imageAlt: "Commercial building with measured reality-capture overlay",
  },
  {
    slug: "existing-conditions",
    path: "/services/existing-conditions",
    kind: "service",
    name: "Existing Conditions Survey",
    title: "Existing Conditions Surveys & Models | C4 Consulting",
    description:
      "Measured existing-conditions documentation for design, renovation and coordination — point cloud, CAD drawings or BIM, from a C4 site capture.",
    eyebrow: "Existing conditions",
    h1: "Existing conditions documentation",
    lede: "Start design from what is actually built — not from old drawings and assumptions.",
    what:
      "An existing-conditions survey documents a building as it stands today. For design teams, it replaces unreliable record drawings and repeated site visits with one measured, shareable dataset.",
    when: ["Early design and feasibility", "Renovation and adaptive reuse", "Routing new systems through existing space", "Due diligence on a property"],
    c4Does: ["Captures the building with the right method for its conditions", "Documents what's visible and accessible without destructive investigation", "Delivers in the format your design team starts from"],
    inputs: ["Areas in scope", "Target deliverable: point cloud, CAD or BIM", "Access and occupancy constraints"],
    deliverables: ["Registered point cloud", "Existing-condition CAD drawings", "Revit existing-conditions model"],
    accuracy: ACCURACY,
    projectTypes: ["Renovation and adaptive reuse", "Healthcare above-ceiling MEP", "Luxury residential", "Commercial and retail"],
    related: ["/services/as-built-documentation", "/services/scan-to-bim", "/services/point-cloud-to-cad", "/resources/lod-200-vs-300-vs-350-existing-conditions", "/services/progress-capture", "/services/portfolio-capture"],
    work: ["shattuck-hospital-mep-scan-to-bim", "fisher-island-luxury-residential-scan-to-bim"],
    faqs: [
      { q: "Can you capture above ceilings or inside walls?", a: "Scanning records what is visible. Above-ceiling MEP can be captured where ceiling tiles can be lifted or the space is accessible; concealed elements inside walls cannot be scanned." },
      { q: "Can you work in occupied buildings?", a: "Yes. Capture can be phased around operations, as on C4's hospital work." },
    ],
    image: "existing",
    imageAlt: "Existing building conditions being documented for renovation",
  },
  {
    slug: "as-built-documentation",
    path: "/services/as-built-documentation",
    kind: "service",
    name: "As-Built Documentation",
    title: "As-Built Documentation & Record Models | C4 Consulting",
    description:
      "Measured as-built documentation for owners, contractors and facility teams — point clouds, record drawings and BIM of what was actually built.",
    eyebrow: "As-built documentation",
    h1: "As-built documentation",
    lede: "A measured record of what was actually built — for handover, operations and the next project.",
    what:
      "As-built documentation records a building after construction or change, capturing where things actually ended up. It supports closeout, facility management and future renovation.",
    when: ["Construction closeout and handover", "Before walls and ceilings close, to record in-wall and overhead work", "Facility and space management", "Owners without a reliable record set"],
    c4Does: ["Captures at the right construction milestone", "Produces record drawings or a record model", "Keeps the point cloud as a permanent reference"],
    inputs: ["Construction stage and schedule", "Areas and systems to record", "Target format"],
    deliverables: ["Registered point cloud", "Record CAD drawings", "Record BIM model", "Matterport tour for visual record where useful"],
    accuracy: ACCURACY,
    projectTypes: ["General contractors", "Owners and facility managers", "Retail rollouts", "Healthcare"],
    related: ["/services/existing-conditions", "/services/matterport", "/services/point-cloud-to-cad", "/services/scan-to-bim"],
    work: ["shattuck-hospital-mep-scan-to-bim"],
    faqs: [{ q: "What's the difference between existing conditions and as-built?", a: "They use the same capture methods. Existing conditions supports design of a future change; as-built records the result of completed work." }],
    image: "documentation",
    imageAlt: "Record drawings produced from measured as-built capture",
  },
  {
    slug: "matterport",
    path: "/services/matterport",
    kind: "service",
    name: "Matterport",
    title: "Matterport Scanning & Virtual Tours | C4 Consulting",
    description:
      "Matterport Pro3 capture for navigable virtual tours, visual documentation and progress records of buildings and properties.",
    eyebrow: "Matterport",
    h1: "Matterport capture",
    lede: "A navigable digital record of the space that anyone can walk through from a browser.",
    what:
      "Matterport produces an immersive, navigable 3D tour of a space with measurable imagery. C4 captures with the Matterport Pro3. It is ideal for visual documentation and communication; for measurement-critical design work, C4 recommends laser scanning.",
    when: ["Visual record of a property or space", "Construction progress documentation", "Remote site familiarization for teams", "Marketing and leasing tours where appropriate"],
    c4Does: ["Captures the space with Matterport Pro3", "Hosts or hands over the tour", "Combines with LiDAR when measured deliverables are also needed"],
    inputs: ["Property and areas to capture", "Purpose of the tour", "Access and staging"],
    deliverables: ["Matterport virtual tour", "Schematic floor plans where available", "Imagery"],
    projectTypes: ["Campus and mixed-use", "Residential", "Construction progress", "Facilities"],
    related: ["/resources/3d-laser-scanning-vs-matterport", "/services/3d-laser-scanning", "/services/as-built-documentation", "/services/reality-capture", "/services/progress-capture"],
    work: ["woodward-camp-campus-reality-capture"],
    faqs: [
      { q: "Is Matterport accurate enough for design?", a: "Matterport is excellent for visual documentation. For design, coordination or fabrication where tolerance matters, C4 recommends laser scanning, sometimes alongside Matterport." },
    ],
    image: "matterport",
    imageAlt: "Navigable Matterport capture of an interior space",
  },
  {
    slug: "drone-photogrammetry",
    path: "/services/drone-photogrammetry",
    kind: "service",
    name: "Drone & Photogrammetry",
    title: "Drone Capture & Photogrammetry Services | C4 Consulting",
    description:
      "Drone and photogrammetry capture for roofs, facades, sites and landscape — orthomosaics, 3D models and aerial documentation where flight is permitted.",
    eyebrow: "Drone and photogrammetry",
    h1: "Drone capture and photogrammetry",
    lede: "Roofs, sites, facades and high areas — captured from above where people and ground scanners can't easily reach.",
    what:
      "Photogrammetry builds measurable 3D models and orthomosaic maps from overlapping photographs. Captured by drone, it documents roofs, exteriors, sites and landscape efficiently, and can be combined with LiDAR for complete coverage.",
    when: ["Roof condition and roof-mounted equipment", "Site and landscape mapping", "Facade and exterior documentation", "High or inaccessible exterior areas"],
    c4Does: ["Assesses whether flight is permitted and appropriate at the site", "Plans flights around airspace, property and safety conditions", "Processes imagery into models and maps", "Aligns aerial data with ground capture when combined"],
    inputs: ["Site location", "Areas to capture", "Known airspace or property restrictions"],
    deliverables: ["Orthomosaic maps", "Photogrammetry 3D models", "Aerial imagery", "Integration with point cloud, CAD or BIM"],
    projectTypes: ["Roofs", "Sites and landscape", "Campuses", "Exterior facades"],
    related: ["/services/reality-capture", "/services/lidar-scanning", "/services/existing-conditions", "/services/progress-capture"],
    work: ["woodward-camp-campus-reality-capture"],
    faqs: [
      { q: "Can you fly anywhere?", a: "No. Drone capture happens only where airspace rules, property permissions and site conditions allow it. Where flight isn't possible, C4 proposes ground-based alternatives." },
    ],
    image: "drone",
    imageAlt: "Aerial drone capture of a building roof and site",
  },
];

export const REMOTE: ServiceContent[] = [
  {
    slug: "remote-bim",
    path: "/remote-bim",
    kind: "remote",
    name: "Remote BIM Production",
    title: "Remote BIM Production Services | C4 Consulting",
    description:
      "Remote BIM and CAD production from your existing scan data — worldwide. Send E57 or ReCap data; C4 delivers Revit and CAD with no site visit.",
    eyebrow: "Remote BIM",
    h1: "Remote BIM production",
    lede: "Send the data, wherever the building is. BIM and CAD production doesn't depend on geography.",
    what:
      "When usable scan or point-cloud data already exists, C4 can produce BIM and CAD deliverables entirely remotely, for customers anywhere in the world. No C4 visit to the property is required.",
    when: ["Your project is outside C4's physical capture markets", "You already scanned, or hired a local scanner", "You need modeling capacity without adding staff"],
    c4Does: ["Reviews supplied data for coverage and quality", "Models existing conditions in Revit, or drafts in CAD", "Delivers files and notes remotely"],
    inputs: ["Registered point cloud: E57, or Autodesk ReCap RCP/RCS", "Scope and level of development", "Your templates or standards, if any"],
    deliverables: ["Revit/BIM existing-conditions models", "CAD existing-condition drawings", "Data-review notes"],
    projectTypes: ["Architects and engineers", "Scanning and survey firms", "Owners with archived scans", "International projects"],
    related: ["/remote-scan-to-bim", "/remote-point-cloud-to-bim", "/remote-point-cloud-to-cad", "/services/point-cloud-to-bim", "/services/portfolio-capture"],
    work: [],
    faqs: [
      { q: "Do you work with customers outside the US?", a: "Yes. Remote BIM/CAD production is geographically independent — C4 works with customers worldwide when usable data is supplied." },
      { q: "How do I send data?", a: "Share it through a file-transfer link of your choice. Start through Scan My Property or contact C4 and describe the dataset." },
    ],
    image: "bimModel",
    imageAlt: "BIM model produced remotely from supplied point-cloud data",
  },
  {
    slug: "remote-scan-to-bim",
    path: "/remote-scan-to-bim",
    kind: "remote",
    name: "Remote Scan-to-BIM",
    title: "Remote Scan-to-BIM | Send Your Scans | C4 Consulting",
    description:
      "Remote Scan-to-BIM: send registered scan data from anywhere and C4 models it in Revit. The modeling half of Scan-to-BIM, with no site visit.",
    eyebrow: "Remote Scan-to-BIM",
    h1: "Remote Scan-to-BIM",
    lede: "Your scans, C4's modeling. The capture happens wherever you are; the BIM comes from C4.",
    what:
      "Remote Scan-to-BIM separates capture from modeling. You — or a local provider — scan the building; C4 registers, reviews and models it. This is useful for projects anywhere in the world, and for scanning firms that need modeling capacity.",
    when: ["You have a scanner but not modeling bandwidth", "A local scanner captured the site", "Projects outside C4's physical markets"],
    c4Does: ["Registers raw scans when needed and supplied in a supported workflow", "Reviews coverage before modeling", "Models to the agreed level of development"],
    inputs: ["Registered point cloud (E57, RCP/RCS)", "Scope and LOD", "Coordinate system, if required"],
    deliverables: ["Revit (RVT) model", "Point cloud review notes", "Views and sheets where scoped"],
    accuracy: "Model accuracy is bounded by the supplied scan data; C4 notes limitations found during review.",
    projectTypes: ["Scanning providers", "Architects", "Engineers", "Owners"],
    related: ["/remote-bim", "/services/scan-to-bim", "/remote-point-cloud-to-bim"],
    work: [],
    faqs: [{ q: "Can you capture the site too?", a: "In C4's physical capture markets, yes — see Scan-to-BIM. Elsewhere, C4 works from data you supply." }],
    image: "scanToBim",
    imageAlt: "Scan data being modeled into BIM remotely",
  },
  {
    slug: "remote-point-cloud-to-bim",
    path: "/remote-point-cloud-to-bim",
    kind: "remote",
    name: "Remote Point Cloud to BIM",
    title: "Remote Point Cloud to BIM & CAD Services | C4 Consulting",
    description:
      "Remote point cloud to BIM for customers nationwide and worldwide. C4 models your E57 or ReCap data into Revit without visiting the property.",
    eyebrow: "Remote point cloud to BIM",
    h1: "Remote point cloud to BIM",
    lede: "National and worldwide point cloud to BIM, from the data you already have.",
    what:
      "Point cloud to BIM needs data, not proximity. C4 models supplied point clouds into Revit existing-conditions models for customers across the US and internationally.",
    when: ["You have usable point-cloud data", "You need a Revit model of existing conditions", "You want a single modeling partner across many locations"],
    c4Does: ["Data review before commitment", "Revit modeling to agreed LOD", "Consistent standards across multi-site programs"],
    inputs: ["E57 or ReCap RCP/RCS", "Scope and LOD", "Templates"],
    deliverables: ["Revit model", "Review notes"],
    projectTypes: ["Multi-site retail and commercial programs", "Architects", "Owners"],
    related: ["/services/point-cloud-to-bim", "/remote-point-cloud-to-cad", "/resources/point-cloud-to-bim-for-architects"],
    work: [],
    faqs: [{ q: "Is there a minimum project size?", a: "Scope is reviewed per project. Describe your dataset through Scan My Property or contact C4." }],
    image: "pointcloud",
    imageAlt: "Point cloud dataset prepared for remote BIM modeling",
  },
  {
    slug: "remote-point-cloud-to-cad",
    path: "/remote-point-cloud-to-cad",
    kind: "remote",
    name: "Remote Point Cloud to CAD",
    title: "Remote Point Cloud to CAD Drafting | C4 Consulting",
    description:
      "Remote point cloud to CAD: send your scan and C4 drafts measured plans, sections and elevations in DWG — for projects anywhere.",
    eyebrow: "Remote point cloud to CAD",
    h1: "Remote point cloud to CAD",
    lede: "Measured 2D drawings from your scan data, drafted remotely.",
    what:
      "C4 drafts CAD existing-condition drawings from point clouds you supply — plans, sections, elevations and reflected ceiling plans — without a site visit.",
    when: ["You need 2D drawings rather than a model", "The site has already been scanned", "The project is outside C4's physical markets"],
    c4Does: ["Reviews supplied data", "Drafts to your standards", "Delivers DWG and PDF"],
    inputs: ["E57 or ReCap RCP/RCS", "Drawing list", "CAD standards"],
    deliverables: ["DWG plans, sections, elevations", "PDF set"],
    projectTypes: ["Architects", "Interior designers", "Property managers"],
    related: ["/services/point-cloud-to-cad", "/remote-point-cloud-to-bim", "/remote-bim"],
    work: [],
    faqs: [{ q: "Can you also produce a BIM model?", a: "Yes — see Remote Point Cloud to BIM." }],
    image: "documentation",
    imageAlt: "CAD drawings drafted remotely from supplied scan data",
  },
];

export interface LocationContent {
  slug: string;
  path: string;
  city: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  serviceArea: string;
  projectTypes: string[];
  services: string[]; // paths
  work: string[];
}

const PHYSICAL = "Physical capture — laser scanning, Matterport and, where permitted, drone — is available in this area through C4's operating network. Scheduling depends on scope and access.";

export const LOCATIONS: LocationContent[] = [
  {
    slug: "washington-dc", path: "/locations/washington-dc", city: "Washington DC",
    title: "3D Laser Scanning & Scan-to-BIM Washington DC | C4",
    description: "C4 serves Washington DC and the surrounding DMV with 3D laser scanning, Scan-to-BIM, existing conditions and Matterport capture.",
    h1: "3D laser scanning and Scan-to-BIM in Washington DC",
    intro: "C4 serves the District and the surrounding DMV region — including nearby Maryland and Northern Virginia jurisdictions — with on-site reality capture and BIM production.",
    serviceArea: "Washington DC and the surrounding DMV area",
    projectTypes: ["Government and institutional buildings", "Historic rowhouse and masonry renovation", "Commercial office repositioning", "Occupied facilities requiring phased capture"],
    services: ["/services/3d-laser-scanning", "/services/scan-to-bim", "/services/existing-conditions", "/services/matterport"],
    work: ["shattuck-hospital-mep-scan-to-bim"],
  },
  {
    slug: "new-york", path: "/locations/new-york", city: "New York",
    title: "3D Laser Scanning & Scan-to-BIM New York | C4",
    description: "Laser scanning, Scan-to-BIM and existing-conditions documentation for New York buildings, interiors and retail fit-outs.",
    h1: "3D laser scanning and Scan-to-BIM in New York",
    intro: "C4 serves New York City projects where tight interiors, dense existing fabric and fast fit-out schedules make measured conditions essential.",
    serviceArea: "New York City",
    projectTypes: ["Pre-war and landmark building renovation", "Retail and tenant fit-out", "High-rise interiors", "Facade documentation"],
    services: ["/services/scan-to-bim", "/services/3d-laser-scanning", "/services/point-cloud-to-cad", "/services/as-built-documentation"],
    work: [],
  },
  {
    slug: "miami", path: "/locations/miami", city: "Miami",
    title: "LiDAR Scanning & Scan-to-BIM Miami | C4 Consulting",
    description: "LiDAR scanning, Scan-to-BIM and existing conditions for Miami and South Florida residential, hospitality and commercial properties.",
    h1: "LiDAR scanning and Scan-to-BIM in Miami",
    intro: "C4 serves Miami and South Florida, including luxury residential work such as its Fisher Island documentation project.",
    serviceArea: "Miami and South Florida",
    projectTypes: ["Luxury residential and condominium renovation", "Hospitality", "Coastal commercial properties", "Roof and exterior documentation"],
    services: ["/services/lidar-scanning", "/services/scan-to-bim", "/services/drone-photogrammetry", "/services/matterport"],
    work: ["fisher-island-luxury-residential-scan-to-bim"],
  },
  {
    slug: "atlanta", path: "/locations/atlanta", city: "Atlanta",
    title: "3D Laser Scanning & Scan-to-BIM Atlanta | C4 Consulting",
    description: "C4 serves Atlanta with 3D laser scanning, existing-conditions capture and Scan-to-BIM for commercial, institutional and industrial buildings.",
    h1: "3D laser scanning and Scan-to-BIM in Atlanta",
    intro: "C4 serves the Atlanta metro area with on-site capture and BIM/CAD production.",
    serviceArea: "The Atlanta metro area",
    projectTypes: ["Commercial and office", "Institutional and campus", "Industrial and warehouse", "Retail"],
    services: ["/services/3d-laser-scanning", "/services/scan-to-bim", "/services/existing-conditions", "/services/lidar-scanning"],
    work: [],
  },
  {
    slug: "houston", path: "/locations/houston", city: "Houston",
    title: "3D Laser Scanning & Scan-to-BIM Houston | C4 Consulting",
    description: "Laser scanning, LiDAR and Scan-to-BIM in Houston for industrial, healthcare and commercial facilities — point cloud, CAD and BIM.",
    h1: "3D laser scanning and Scan-to-BIM in Houston",
    intro: "C4 serves the Houston area, where large facilities and complex MEP make measured existing conditions valuable before any change.",
    serviceArea: "The Houston metro area",
    projectTypes: ["Industrial facilities", "Healthcare", "Commercial", "Storm-related repair and documentation"],
    services: ["/services/3d-laser-scanning", "/services/lidar-scanning", "/services/scan-to-bim", "/services/as-built-documentation"],
    work: ["shattuck-hospital-mep-scan-to-bim"],
  },
  {
    slug: "los-angeles", path: "/locations/los-angeles", city: "Los Angeles",
    title: "3D Laser Scanning & Scan-to-BIM Los Angeles | C4",
    description: "3D laser scanning, Scan-to-BIM and Matterport in Los Angeles for residential, hospitality, commercial and entertainment properties.",
    h1: "3D laser scanning and Scan-to-BIM in Los Angeles",
    intro: "C4 serves Los Angeles and Southern California, including coastal commercial work such as the Bel Air Bay Club.",
    serviceArea: "Los Angeles and Southern California",
    projectTypes: ["High-end residential", "Hospitality and private clubs", "Commercial and retail", "Entertainment facilities"],
    services: ["/services/3d-laser-scanning", "/services/scan-to-bim", "/services/matterport", "/services/drone-photogrammetry"],
    work: [],
  },
];
export const PHYSICAL_NOTE = PHYSICAL;

export interface CaseStudyContent {
  slug: string;
  path: string;
  deploymentId: string;
  title: string;
  description: string;
  h1: string;
  location?: string;
  approach: string[];
  deliverables: string[];
  services: string[];
}

export const CASE_STUDIES: CaseStudyContent[] = [
  {
    slug: "fisher-island-luxury-residential-scan-to-bim",
    path: "/projects/fisher-island-luxury-residential-scan-to-bim",
    deploymentId: "DPL.01",
    title: "Fisher Island Scan-to-BIM Case Study | C4 Consulting",
    description: "How C4 used terrestrial LiDAR and Scan-to-BIM to document a landmark luxury residential cooperative on Fisher Island, Miami.",
    h1: "Fisher Island: luxury residential Scan-to-BIM",
    location: "Fisher Island, Miami, Florida",
    approach: ["Terrestrial LiDAR capture of existing conditions", "Point cloud registration", "Scan-to-BIM modeling in Revit", "Documentation produced from the model"],
    deliverables: ["Measured Revit model", "Plans, sections and elevations"],
    services: ["/services/scan-to-bim", "/services/3d-laser-scanning", "/services/existing-conditions"],
  },
  {
    slug: "woodward-camp-campus-reality-capture",
    path: "/projects/woodward-camp-campus-reality-capture",
    deploymentId: "DPL.02",
    title: "Woodward Camp Campus Reality Capture | C4 Consulting",
    description: "Campus-scale reality capture across two multi-acre campuses using LiDAR, photogrammetry and a Matterport digital twin.",
    h1: "Woodward Camp: campus-scale reality capture",
    approach: ["LiDAR capture of buildings and outdoor facilities", "Photogrammetry for site coverage", "Matterport capture for a navigable twin", "Federated model across both campuses"],
    deliverables: ["Measured archival record", "Navigable spatial twin"],
    services: ["/services/reality-capture", "/services/lidar-scanning", "/services/matterport", "/services/drone-photogrammetry"],
  },
  {
    slug: "shattuck-hospital-mep-scan-to-bim",
    path: "/projects/shattuck-hospital-mep-scan-to-bim",
    deploymentId: "DPL.04",
    title: "Hospital Above-Ceiling MEP Scan-to-BIM | C4 Consulting",
    description: "Phased LiDAR and MEP Scan-to-BIM of above-ceiling conditions in an occupied hospital, avoiding exploratory demolition.",
    h1: "Shattuck Hospital: above-ceiling MEP Scan-to-BIM",
    approach: ["Phased LiDAR capture around clinical operations", "MEP Scan-to-BIM modeling", "Coordination support for new system routing"],
    deliverables: ["Existing-conditions MEP model"],
    services: ["/services/scan-to-bim", "/services/existing-conditions", "/services/as-built-documentation"],
  },
];

export interface ResourceContent {
  slug: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  summary: string;
  sections: { h: string; p: string[] }[];
  related: string[];
}

export const RESOURCES: ResourceContent[] = [
  {
    slug: "what-is-scan-to-bim",
    path: "/resources/what-is-scan-to-bim",
    title: "What Is Scan-to-BIM? A Practical Guide | C4 Consulting",
    description: "What Scan-to-BIM is, how the process works from laser scan to Revit model, what LOD means and when it's worth doing.",
    h1: "What is Scan-to-BIM?",
    summary: "Scan-to-BIM turns a laser scan of an existing building into a BIM model of what is actually there.",
    sections: [
      { h: "The short answer", p: ["Scan-to-BIM is the process of capturing an existing building with 3D laser scanning and modeling its real conditions in BIM software such as Revit. The result is an intelligent model built from measurement rather than from old drawings."] },
      { h: "How the process works", p: ["1. Scoping — agree the areas, disciplines and level of development (LOD).", "2. Capture — the building is scanned from many positions, or with a mobile mapping system.", "3. Registration — individual scans are aligned into one coordinated point cloud.", "4. Modeling — walls, floors, openings, structure and, where scoped, MEP are modeled against the point cloud.", "5. Delivery — the model is delivered alongside the registered point cloud for reference."] },
      { h: "What LOD should you ask for?", p: ["Level of development describes how much geometric and informational detail each element carries. C4 typically models existing conditions at LOD 300+ depending on scope. Higher is not always better — model to what the design or construction decision actually needs."] },
      { h: "How accurate is it?", p: [ACCURACY] },
      { h: "When is it worth it?", p: ["Scan-to-BIM pays off when existing drawings are missing or unreliable, when new work must fit precisely into existing structure, or when many consultants need one shared baseline. For simple visual documentation, a Matterport tour may be enough."] },
    ],
    related: ["/services/scan-to-bim", "/services/point-cloud-to-bim", "/resources/lod-200-vs-300-vs-350-existing-conditions"],
  },
  {
    slug: "how-accurate-is-3d-laser-scanning",
    path: "/resources/how-accurate-is-3d-laser-scanning",
    title: "How Accurate Is 3D Laser Scanning? | C4 Consulting",
    description: "What determines 3D laser scanning accuracy — equipment, registration, conditions and modeling — and what tolerances to expect in practice.",
    h1: "How accurate is 3D laser scanning?",
    summary: "Accuracy depends on the whole chain — scanner, registration, site conditions and how the data is modeled.",
    sections: [
      { h: "The practical range", p: [ACCURACY] },
      { h: "What affects accuracy", p: ["Equipment: terrestrial scanners like the Leica RTC360 capture from fixed positions with high precision; mobile mapping systems like the NavVis VLX trade some precision for speed and coverage.", "Registration: how well individual scans are tied together determines how errors accumulate across a building.", "Conditions: reflective, dark or moving surfaces, clutter and limited line of sight all affect results.", "Modeling: a BIM model is an interpretation of the point cloud. Walls are modeled as planes even when the real wall is not perfectly flat, so modeled geometry is only as precise as the LOD and modeling rules allow."] },
      { h: "Ask the right question", p: ["Instead of asking for the highest possible accuracy, tell your provider what the data is for — fabrication, coordination, design or visual record. That determines the method, the tolerance worth paying for and the deliverable."] },
    ],
    related: ["/services/3d-laser-scanning", "/resources/terrestrial-lidar-vs-mobile-mapping", "/services/lidar-scanning"],
  },
  {
    slug: "e57-vs-rcp-vs-rcs",
    path: "/resources/e57-vs-rcp-vs-rcs",
    title: "E57 vs RCP vs RCS for Scan-to-BIM | C4 Consulting",
    description: "The difference between E57, RCP and RCS point-cloud files, and which to send for point cloud to BIM or CAD work.",
    h1: "E57 vs RCP vs RCS for Scan-to-BIM",
    summary: "Which point-cloud file to send when you want a BIM model or CAD drawings made from your scan.",
    sections: [
      { h: "E57", p: ["E57 is a vendor-neutral, open file format for 3D imaging data, standardized by ASTM (E2807). Most scanners and processing software can export it, which makes it the safest format for exchanging point clouds between companies and software."] },
      { h: "RCS and RCP", p: ["RCS and RCP are Autodesk ReCap formats. An RCS file holds an individual scan; an RCP is a ReCap project file that references a set of RCS scans. Revit and other Autodesk tools link to RCP/RCS directly."] },
      { h: "What to send C4", p: ["For point cloud to BIM or CAD, send a registered E57 export, or a ReCap RCP project together with all of its referenced RCS files. An RCP on its own is only an index — without the RCS files it contains no points.", "If your data is in another format, describe it first and C4 will confirm whether it can be used."] },
    ],
    related: ["/services/point-cloud-to-bim", "/remote-point-cloud-to-bim", "/remote-point-cloud-to-cad"],
  },
  {
    slug: "lod-200-vs-300-vs-350-existing-conditions",
    path: "/resources/lod-200-vs-300-vs-350-existing-conditions",
    title: "LOD 200 vs 300 vs 350 for Existing Conditions | C4 Consulting",
    description: "What LOD 200, 300 and 350 mean for existing-conditions BIM models, and how to choose the right level for your project.",
    h1: "LOD 200 vs LOD 300 vs LOD 350 for existing conditions",
    summary: "How to choose a level of development for an existing-conditions model.",
    sections: [
      { h: "What LOD means", p: ["Level of development (LOD) describes how reliable and detailed each model element is. It's commonly referenced through the BIMForum LOD Specification. For existing conditions, LOD describes how closely modeled elements represent what was captured."] },
      { h: "LOD 200", p: ["Elements are generic placeholders with approximate size, shape and location. Suitable for massing, early feasibility and space planning."] },
      { h: "LOD 300", p: ["Elements are modeled with specific size, shape, location and orientation. This is the typical baseline for design development on renovation work, and C4 typically models existing conditions at LOD 300+ depending on scope."] },
      { h: "LOD 350", p: ["Adds the interfaces between elements and systems — connections, supports and clearances. Useful where new work must coordinate tightly with existing structure or MEP."] },
      { h: "How to choose", p: ["Choose per element, not per project: architecture at one level and MEP at another is common. Model to what the next decision needs; extra detail costs time without adding value if nobody uses it."] },
    ],
    related: ["/services/scan-to-bim", "/services/existing-conditions", "/resources/what-is-scan-to-bim"],
  },
  {
    slug: "3d-laser-scanning-vs-matterport",
    path: "/resources/3d-laser-scanning-vs-matterport",
    title: "3D Laser Scanning vs Matterport | C4 Consulting",
    description: "When to use 3D laser scanning, when Matterport is enough, and when to combine them for existing-conditions projects.",
    h1: "3D laser scanning vs Matterport",
    summary: "Both capture spaces in 3D, but they answer different questions.",
    sections: [
      { h: "Matterport", p: ["Matterport (C4 uses the Pro3) produces a navigable, photographic 3D tour. It's excellent for visual documentation, progress records, remote familiarization and property presentation."] },
      { h: "3D laser scanning", p: ["Laser scanning produces a dense measured point cloud intended for CAD, BIM, coordination and fabrication — work where tolerance matters."] },
      { h: "Which do you need?", p: ["If the question is \"what does it look like?\", Matterport is often enough. If the question is \"exactly where is it?\", use laser scanning. Many projects use both: laser scanning for design data and Matterport so everyone can see the space."] },
    ],
    related: ["/services/matterport", "/services/3d-laser-scanning", "/services/reality-capture"],
  },
  {
    slug: "terrestrial-lidar-vs-mobile-mapping",
    path: "/resources/terrestrial-lidar-vs-mobile-mapping",
    title: "Terrestrial LiDAR vs Mobile Mapping | C4 Consulting",
    description: "Terrestrial laser scanning vs mobile mapping for building capture: precision, speed, coverage and when to combine them.",
    h1: "Terrestrial LiDAR vs mobile mapping",
    summary: "Stationary precision or moving speed — and why many projects use both.",
    sections: [
      { h: "Terrestrial LiDAR", p: ["A terrestrial scanner, such as the Leica RTC360, is set up at a series of fixed positions. It favors precision and detail and suits millwork, structure, MEP and facades."] },
      { h: "Mobile mapping", p: ["Mobile systems, such as the NavVis VLX (wearable) or Hovermap, capture continuously while moving. They favor speed and coverage across large floors, campuses and complex circulation."] },
      { h: "Choosing", p: ["C4 recommends the method — or a combination — based on the deliverable, required tolerance, site size and access. You don't need to choose the equipment yourself."] },
    ],
    related: ["/services/lidar-scanning", "/services/3d-laser-scanning", "/resources/how-accurate-is-3d-laser-scanning"],
  },
  {
    slug: "how-to-prepare-for-a-3d-laser-scanning-survey",
    path: "/resources/how-to-prepare-for-a-3d-laser-scanning-survey",
    title: "How to Prepare for a 3D Laser Scanning Survey | C4 Consulting",
    description: "A practical checklist for preparing a building for a 3D laser scan: access, scope, clutter, occupancy and deliverables.",
    h1: "How to prepare for a 3D laser scanning survey",
    summary: "A short checklist that makes capture faster and the data more complete.",
    sections: [
      { h: "Before the visit", p: ["Define the scope: which floors, rooms, exterior areas and systems.", "Name the deliverable: point cloud, CAD, BIM, tour — and who will use it.", "Share any existing drawings for reference and note known changes.", "Tell C4 about occupancy, security, working hours and restricted areas."] },
      { h: "On the day", p: ["Provide access to every area in scope, including keys, ceilings and roofs where needed.", "Reduce clutter and movement where practical — scanners record what they can see.", "Lift ceiling tiles in advance if above-ceiling conditions are in scope and permitted."] },
      { h: "After capture", p: ["Confirm any areas that could not be accessed so they are noted in the deliverable, rather than assumed."] },
    ],
    related: ["/services/3d-laser-scanning", "/services/existing-conditions", "/services/scan-to-bim"],
  },
];

/* ------------------------------------------------------------------ registry */

export interface SeoRoute {
  path: string;
  title: string;
  description: string;
  lastmod: string;
  section: "home" | "service" | "remote" | "location" | "project" | "resource" | "company" | "capability";
  priority: number;
}

const r = (path: string, title: string, description: string, section: SeoRoute["section"], priority = 0.7): SeoRoute => ({
  path, title, description, section, priority, lastmod: CONTENT_UPDATED,
});

export const SEO_ROUTES: SeoRoute[] = [
  r("/", "Reality Capture, 3D Laser Scanning & Scan-to-BIM | C4 Consulting",
    "C4 Consulting turns buildings, spaces and sites into accurate digital information: 3D laser scanning, Scan-to-BIM, point cloud to BIM/CAD and existing conditions.", "home", 1.0),
  r("/services", "Services: Laser Scanning, Scan-to-BIM & Reality Capture | C4",
    "C4's reality capture and BIM services: 3D laser scanning, LiDAR, Scan-to-BIM, point cloud to BIM and CAD, Matterport, drone and existing conditions.", "service", 0.9),
  ...SERVICES.map((s) => r(s.path, s.title, s.description, "service", 0.8)),
  ...REMOTE.map((s) => r(s.path, s.title, s.description, "remote", 0.8)),
  r("/services/progress-capture", "Construction Progress Capture & Reality Documentation | C4 Consulting",
    "Recurring reality capture through construction and renovation: baseline, milestone and closeout laser scanning, Matterport and drone documentation from C4.", "service", 0.8),
  r("/services/portfolio-capture", "Portfolio Reality Capture & Scan-to-BIM Programs | C4 Consulting",
    "Multi-site 3D laser scanning and Scan-to-BIM programs: one C4 relationship and one standardized workflow across your properties, facilities and markets.", "service", 0.8),
  r("/locations", "Service Areas: Where C4 Captures On Site | C4 Consulting",
    "Markets where C4 provides on-site reality capture — Washington DC, New York, Miami, Atlanta, Houston and Los Angeles — plus remote BIM worldwide.", "location", 0.7),
  ...LOCATIONS.map((l) => r(l.path, l.title, l.description, "location", 0.7)),
  r("/work", "Selected Work: Reality Capture & BIM Projects | C4 Consulting",
    "Selected C4 projects: Fisher Island, Woodward Camp, Bel Air Bay Club, Shattuck Hospital and national retail reality capture and BIM programs.", "project", 0.7),
  ...CASE_STUDIES.map((c) => r(c.path, c.title, c.description, "project", 0.6)),
  r("/resources", "Resources: Scan-to-BIM & Laser Scanning Guides | C4 Consulting",
    "Practical guides on Scan-to-BIM, laser scanning accuracy, point-cloud file formats, LOD and choosing capture methods.", "resource", 0.6),
  ...RESOURCES.map((a) => r(a.path, a.title, a.description, "resource", 0.6)),
  r("/capabilities", "Capabilities: Reality Capture, BIM & Digital Twins | C4 Consulting",
    "C4's five disciplines: reality capture, BIM intelligence, digital twins, construction automation and technology strategy.", "capability", 0.6),
  r("/capabilities/reality-capture", "Reality Capture Capability | C4 Consulting", "How C4 approaches reality capture: methods, platforms, workflow and deliverables.", "capability", 0.5),
  r("/capabilities/bim-intelligence", "BIM Intelligence Capability | C4 Consulting", "C4's BIM intelligence discipline: modeling, coordination and model data workflows.", "capability", 0.5),
  r("/capabilities/digital-twins", "Digital Twins Capability | C4 Consulting", "C4's digital twin discipline: navigable, measured records of buildings and sites.", "capability", 0.5),
  r("/capabilities/construction-automation", "Construction Automation Capability | C4 Consulting", "C4's construction automation discipline: connecting model data, reporting and workflows.", "capability", 0.5),
  r("/capabilities/technology-strategy", "Technology Strategy Capability | C4 Consulting", "C4's technology strategy discipline for owners, builders and design firms.", "capability", 0.5),
  r("/about", "About C4 Consulting | Reality Capture & BIM", "About C4 Consulting (Creative Coordinated Construction Consulting LLC), a reality capture and BIM consultancy for the built environment.", "company", 0.5),
  r("/contact", "Contact C4 Consulting", "Contact C4 Consulting about laser scanning, Scan-to-BIM, point cloud to BIM/CAD or remote BIM production.", "company", 0.5),
  r("/privacy", "Privacy Policy | C4 Consulting", "How C4 Consulting collects and uses information submitted through consultc4.com.", "company", 0.2),
];

/** Routes that render but must not be indexed. */
export const NOINDEX_PREFIXES = ["/admin", "/scan", "/shop", "/scanar"];

export const findRoute = (path: string) => SEO_ROUTES.find((x) => x.path === path);
export const allContentPaths = () => new Set(SEO_ROUTES.map((x) => x.path));
const STATIC_LABELS: Record<string, string> = {
  "/": "Home", "/services": "All services", "/services/progress-capture": "Progress Capture", "/services/portfolio-capture": "Portfolio Capture", "/locations": "Locations", "/work": "Selected work",
  "/resources": "Resources", "/contact": "Contact C4", "/about": "About C4", "/capabilities": "Capabilities",
};
export const labelFor = (path: string): string =>
  STATIC_LABELS[path] ??
  [...SERVICES, ...REMOTE].find((s) => s.path === path)?.name ??
  RESOURCES.find((a) => a.path === path)?.h1 ??
  LOCATIONS.find((l) => l.path === path)?.city ??
  CASE_STUDIES.find((c) => c.path === path)?.h1 ??
  path;
