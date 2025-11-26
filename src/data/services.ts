import { Service } from "@/types/service";

export const services: Service[] = [
  // Hardware
  {
    id: "scanar-360",
    category: "Hardware",
    name: "scanAR 360",
    shortDescription: "Next-generation 360° reality capture system - Preorder",
    description: "Revolutionary 360-degree scanning technology combining LiDAR precision with photogrammetry detail. The scanAR 360 captures complete environments in a single setup, delivering unmatched speed and accuracy for reality capture professionals.",
    startingPrice: 150000,
    image: "scanar-360",
    features: [
      "360° field of view",
      "Sub-millimeter accuracy",
      "Integrated photogrammetry",
      "Real-time registration",
      "Cloud processing",
      "Compact & portable"
    ],
    deliverables: [
      "Full Sphere Point Cloud",
      "HDR 360° Imagery",
      "Registered Model",
      "BIM-Ready Data",
      "Virtual Tour Files",
      "Complete Documentation"
    ],
    reviews: [
      {
        id: "r14",
        author: "Alex Rivera",
        rating: 5,
        comment: "Beta tested the scanAR 360. It's a game-changer - capturing entire floors in minutes with incredible detail.",
        date: "2024-03-15"
      }
    ],
    formFields: [
      {
        id: "project-type",
        label: "Project Type",
        type: "select",
        options: ["Commercial Building", "Industrial Facility", "Historic Site", "Infrastructure", "Other"],
        required: true
      },
      {
        id: "coverage-area",
        label: "Total Coverage Area (sq ft)",
        type: "text",
        required: true
      }
    ]
  },
  {
    id: "scanar",
    category: "Hardware",
    name: "scanAR",
    shortDescription: "Professional handheld LiDAR scanning system - Preorder",
    description: "Advanced handheld scanning solution combining mobility with professional accuracy. The scanAR system delivers rapid data capture with real-time visualization, perfect for tight spaces and complex environments where traditional scanners can't reach.",
    startingPrice: 10000,
    image: "scanar",
    features: [
      "Handheld mobility",
      "±5mm accuracy",
      "Real-time preview",
      "SLAM technology",
      "Long battery life",
      "Ruggedized design"
    ],
    deliverables: [
      "Registered Point Cloud",
      "Colored Scan Data",
      "Trajectory Path",
      "2D Floor Plans",
      "3D Mesh Export",
      "Mobile App Data"
    ],
    reviews: [
      {
        id: "r15",
        author: "Jordan Martinez",
        rating: 5,
        comment: "Perfect for our renovation projects. Gets into spaces our tripod scanner can't and delivers quality data.",
        date: "2024-03-10"
      },
      {
        id: "r16",
        author: "Sam Patterson",
        rating: 5,
        comment: "The mobility is incredible. We're completing scans in half the time.",
        date: "2024-02-25"
      }
    ],
    formFields: [
      {
        id: "space-type",
        label: "Space Type",
        type: "select",
        options: ["Interior Spaces", "Exterior", "Mixed Environment", "Industrial", "Other"],
        required: true
      },
      {
        id: "access-challenges",
        label: "Access Challenges or Constraints",
        type: "textarea",
        required: false
      }
    ]
  },
  {
    id: "scanhub",
    category: "Software",
    name: "scanHUB",
    shortDescription: "Post-processing software for scanAR systems - Preorder",
    description: "Professional post-processing software designed specifically for scanAR and scanAR 360 systems. Powerful tools for point cloud processing, registration, and export to industry-standard formats.",
    startingPrice: 1000,
    image: "scanhub",
    features: [
      "Optimized for scanAR data",
      "Automated registration",
      "Cloud processing",
      "Multiple export formats",
      "Real-time preview",
      "Batch processing"
    ],
    deliverables: [
      "Software License (1 Year)",
      "Installation Package",
      "User Manual",
      "Video Tutorials",
      "Technical Support",
      "Free Updates"
    ],
    reviews: [],
    formFields: [
      {
        id: "license-type",
        label: "License Type",
        type: "select",
        options: ["Single User", "Multi-User (5 seats)", "Enterprise"],
        required: true
      }
    ]
  },

  // Reality Capture Services
  {
    id: "lidar-scanning",
    category: "Reality Capture",
    name: "LiDAR Scanning",
    shortDescription: "High-precision 3D scanning for as-built documentation",
    description: "Professional LiDAR scanning services providing millimeter-accurate 3D point clouds for as-built documentation, BIM integration, and facility management. Perfect for complex architectural environments, industrial facilities, and historic preservation. Pricing: $1,000 flat fee + $0.15/sqft up to 20,000 sqft, then $0.20/sqft above 20,000 sqft. Plus 8% tax.",
    startingPrice: 1000,
    image: "lidar",
    features: [
      "±2mm accuracy",
      "Full-color point clouds",
      "BIM-ready deliverables",
      "Fast site capture",
      "Minimal disruption"
    ],
    deliverables: [
      "Raw Point Cloud (E57/LAS)",
      "Registered Point Cloud",
      "Cleaned & Classified Point Cloud",
      "2D Floor Plans",
      "3D BIM Model (Revit)",
      "Orthophotos",
      "Mesh Model"
    ],
    reviews: [
      {
        id: "r1",
        author: "Sarah Mitchell",
        rating: 5,
        comment: "Exceptional accuracy and turnaround time. The team was professional and the deliverables exceeded expectations.",
        date: "2024-01-15"
      },
      {
        id: "r2",
        author: "Michael Chen",
        rating: 5,
        comment: "Used for our hospital renovation project. The precision was critical and C4 delivered flawlessly.",
        date: "2024-02-20"
      }
    ],
    formFields: [
      {
        id: "building-size",
        label: "Approximate Building Size (sq ft)",
        type: "text",
        required: true
      },
      {
        id: "floors",
        label: "Number of Floors",
        type: "text",
        required: true
      },
      {
        id: "site-access",
        label: "Site Access Notes",
        type: "textarea",
        required: false
      }
    ]
  },
  {
    id: "photogrammetry",
    category: "Reality Capture",
    name: "Photogrammetry",
    shortDescription: "Detailed 3D models from high-resolution photography",
    description: "Advanced photogrammetry services creating accurate 3D models and textures from photographs. Ideal for facade documentation, heritage preservation, and creating realistic digital twins. Pricing: $1,000 flat fee + $0.15/sqft up to 20,000 sqft, then $0.20/sqft above 20,000 sqft. Plus 8% tax.",
    startingPrice: 1000,
    image: "photogrammetry",
    features: [
      "Photo-realistic textures",
      "High-resolution models",
      "Scalable to any size",
      "Cost-effective",
      "Detailed facades"
    ],
    deliverables: [
      "3D Textured Mesh",
      "High-Resolution Orthophotos",
      "Point Cloud",
      "CAD Drawings",
      "BIM Integration",
      "4K Texture Maps"
    ],
    reviews: [
      {
        id: "r3",
        author: "Jennifer Lopez",
        rating: 5,
        comment: "Perfect for our historic building documentation. The textures were incredibly detailed.",
        date: "2024-01-28"
      }
    ],
    formFields: [
      {
        id: "structure-type",
        label: "Structure Type",
        type: "select",
        options: ["Building Facade", "Interior Space", "Monument", "Landscape", "Other"],
        required: true
      },
      {
        id: "coverage-area",
        label: "Coverage Area Description",
        type: "textarea",
        required: true
      }
    ]
  },
  {
    id: "drone-services",
    category: "Reality Capture",
    name: "Drone Services",
    shortDescription: "Aerial documentation and site analysis",
    description: "Professional drone services for site surveys, progress documentation, and aerial mapping. FAA-certified pilots with advanced drone technology for construction sites, infrastructure, and large-scale facilities. Pricing: $1,000 flat fee + $0.15/sqft up to 20,000 sqft, then $0.20/sqft above 20,000 sqft. Plus 8% tax.",
    startingPrice: 1000,
    image: "drone",
    features: [
      "FAA certified pilots",
      "4K video capability",
      "Aerial mapping",
      "Progress tracking",
      "Site inspection"
    ],
    deliverables: [
      "Aerial Photographs (4K)",
      "Video Documentation",
      "Orthomosaic Maps",
      "3D Site Model",
      "Topographic Survey",
      "Volume Calculations",
      "Progress Reports"
    ],
    reviews: [
      {
        id: "r4",
        author: "David Brown",
        rating: 5,
        comment: "Regular progress documentation for our construction site. Always on time and high quality.",
        date: "2024-03-05"
      }
    ],
    formFields: [
      {
        id: "site-size",
        label: "Site Size (acres)",
        type: "text",
        required: true
      },
      {
        id: "flight-restrictions",
        label: "Known Flight Restrictions",
        type: "textarea",
        required: false
      }
    ]
  },
  
  // BIM Services
  {
    id: "bim-coordination",
    category: "BIM Services",
    name: "BIM Coordination",
    shortDescription: "Multi-discipline clash detection and coordination",
    description: "Comprehensive BIM coordination services ensuring all building systems work together seamlessly. Identify and resolve conflicts before construction begins, saving time and money. Pricing: $1/sqft per phase (existing, demo, proposed, record). Plus 8% tax.",
    startingPrice: 1,
    image: "bim-coord",
    features: [
      "Clash detection",
      "Multi-discipline coordination",
      "Navisworks expertise",
      "Coordination meetings",
      "Issue tracking"
    ],
    deliverables: [
      "Clash Detection Report",
      "Coordinated Model",
      "Issue Log",
      "Coordination Drawings",
      "Meeting Minutes",
      "Resolution Documentation"
    ],
    reviews: [
      {
        id: "r5",
        author: "Robert Martinez",
        rating: 5,
        comment: "Caught multiple conflicts that would have been costly on site. Excellent coordination throughout.",
        date: "2024-02-10"
      }
    ],
    formFields: [
      {
        id: "project-size",
        label: "Project Size (sq ft)",
        type: "text",
        required: true
      },
      {
        id: "disciplines",
        label: "Disciplines to Coordinate",
        type: "multiselect",
        options: ["Architecture", "Structural", "MEP", "Civil", "Landscape"],
        required: true
      }
    ]
  },
  {
    id: "2d-cad",
    category: "BIM Services",
    name: "2D CAD Services",
    shortDescription: "Professional 2D drafting and documentation",
    description: "Expert 2D CAD drafting services for construction documents, as-builts, and design development. Precision drafting in AutoCAD with industry-standard conventions. Pricing: $1/sqft per phase (existing, demo, proposed, record). Plus 8% tax.",
    startingPrice: 1,
    image: "2d-cad",
    features: [
      "AutoCAD expertise",
      "Construction documents",
      "As-built drawings",
      "Detail drawings",
      "Fast turnaround"
    ],
    deliverables: [
      "CAD Files (DWG)",
      "PDF Documents",
      "Plot-ready Sheets",
      "Detail Drawings",
      "Markup Set"
    ],
    reviews: [
      {
        id: "r6",
        author: "Lisa Anderson",
        rating: 5,
        comment: "Clean, accurate drawings. Great communication throughout the process.",
        date: "2024-03-12"
      }
    ]
  },
  {
    id: "3d-modeling",
    category: "BIM Services",
    name: "3D BIM Modeling",
    shortDescription: "Detailed Revit and BIM modeling services",
    description: "Professional 3D BIM modeling in Revit, creating intelligent building models with accurate geometry, data, and documentation. From design through construction documentation. Pricing: $1/sqft per phase (existing, demo, proposed, record). Plus 8% tax.",
    startingPrice: 1,
    image: "3d-model",
    features: [
      "Revit native",
      "LOD 100-500",
      "Parametric families",
      "Data-rich models",
      "Visualization ready"
    ],
    deliverables: [
      "Revit Model (RVT)",
      "IFC Export",
      "Navisworks Model",
      "Rendered Views",
      "Schedule Extraction",
      "Model Documentation"
    ],
    reviews: [
      {
        id: "r7",
        author: "Tom Wilson",
        rating: 5,
        comment: "High-quality Revit models that integrated perfectly with our workflow.",
        date: "2024-01-22"
      }
    ],
    formFields: [
      {
        id: "lod-level",
        label: "Required Level of Detail (LOD)",
        type: "select",
        options: ["LOD 100", "LOD 200", "LOD 300", "LOD 350", "LOD 400", "LOD 500"],
        required: true
      }
    ]
  },
  {
    id: "construction-drawings",
    category: "BIM Services",
    name: "Construction Drawings",
    shortDescription: "Complete construction document sets",
    description: "Full construction document preparation from BIM models, including plans, sections, elevations, details, and schedules. Coordinated and ready for permit and construction. Pricing: $400 per sheet. Plus 8% tax.",
    startingPrice: 400,
    image: "drawings",
    features: [
      "Permit-ready",
      "Fully coordinated",
      "Detail-rich",
      "Code compliant",
      "Multiple formats"
    ],
    deliverables: [
      "Complete Drawing Set",
      "PDF Documents",
      "DWG Files",
      "Specification Support",
      "Revision Tracking"
    ],
    reviews: [
      {
        id: "r8",
        author: "Emily Johnson",
        rating: 5,
        comment: "Thorough documentation that passed plan review on first submission.",
        date: "2024-02-28"
      }
    ]
  },

  // Training
  {
    id: "autocad-training",
    category: "Training",
    name: "AutoCAD Training",
    shortDescription: "Professional AutoCAD training for all levels",
    description: "Comprehensive AutoCAD training from basics to advanced techniques. Customized curriculum for your team's needs, including 2D drafting, 3D modeling, and workflow optimization. Pricing: $6,000 for 1 week remote, $10,000 for 2 weeks remote. Add $1,000 for in-person delivery. Plus 8% tax.",
    startingPrice: 6000,
    image: "autocad",
    features: [
      "All skill levels",
      "Custom curriculum",
      "Hands-on exercises",
      "Industry workflows",
      "Certification prep"
    ],
    deliverables: [
      "Training Materials",
      "Practice Files",
      "Video Recordings",
      "Quick Reference Guides",
      "Certificate of Completion"
    ],
    reviews: [
      {
        id: "r9",
        author: "Mark Thompson",
        rating: 5,
        comment: "Excellent instructor. Our team productivity improved significantly.",
        date: "2024-03-01"
      }
    ],
    formFields: [
      {
        id: "duration",
        label: "Training Duration",
        type: "select",
        options: ["1 Week Remote ($6,000)", "2 Weeks Remote ($10,000)", "1 Week In-Person ($7,000)", "2 Weeks In-Person ($11,000)"],
        required: true
      },
      {
        id: "skill-level",
        label: "Current Skill Level",
        type: "select",
        options: ["Beginner", "Intermediate", "Advanced"],
        required: true
      },
      {
        id: "participant-count",
        label: "Number of Participants",
        type: "text",
        required: true
      },
      {
        id: "focus-areas",
        label: "Specific Topics of Interest",
        type: "textarea",
        required: false
      }
    ]
  },
  {
    id: "revit-training",
    category: "Training",
    name: "Revit Training",
    shortDescription: "BIM expertise through Revit training",
    description: "Master Autodesk Revit with our comprehensive training programs. Learn BIM workflows, family creation, collaboration tools, and project management in Revit. Pricing: $6,000 for 1 week remote, $10,000 for 2 weeks remote. Add $1,000 for in-person delivery. Plus 8% tax.",
    startingPrice: 6000,
    image: "revit",
    features: [
      "BIM fundamentals",
      "Family creation",
      "Project workflows",
      "Collaboration tools",
      "Real projects"
    ],
    deliverables: [
      "Training Materials",
      "Sample Projects",
      "Family Library",
      "Video Tutorials",
      "Certificate of Completion"
    ],
    reviews: [
      {
        id: "r10",
        author: "Amanda White",
        rating: 5,
        comment: "Transitioned our team from CAD to BIM seamlessly. Great training.",
        date: "2024-02-15"
      }
    ],
    formFields: [
      {
        id: "duration",
        label: "Training Duration",
        type: "select",
        options: ["1 Week Remote ($6,000)", "2 Weeks Remote ($10,000)", "1 Week In-Person ($7,000)", "2 Weeks In-Person ($11,000)"],
        required: true
      },
      {
        id: "skill-level",
        label: "Current Skill Level",
        type: "select",
        options: ["Beginner", "Intermediate", "Advanced"],
        required: true
      },
      {
        id: "participant-count",
        label: "Number of Participants",
        type: "text",
        required: true
      }
    ]
  },
  {
    id: "acc-training",
    category: "Training",
    name: "ACC Training",
    shortDescription: "Autodesk Construction Cloud platform training",
    description: "Learn to leverage Autodesk Construction Cloud (ACC) for project collaboration, document management, and field coordination. Maximize your cloud-based construction workflows. Pricing: $6,000 for 1 week remote, $10,000 for 2 weeks remote. Add $1,000 for in-person delivery. Plus 8% tax.",
    startingPrice: 6000,
    image: "acc",
    features: [
      "Cloud collaboration",
      "Document management",
      "Field tools",
      "Mobile apps",
      "Integration workflows"
    ],
    deliverables: [
      "Platform Training",
      "Setup Guides",
      "Best Practices",
      "Video Tutorials",
      "Certificate of Completion"
    ],
    reviews: [
      {
        id: "r11",
        author: "Chris Lee",
        rating: 5,
        comment: "Finally understood how to use ACC effectively. Game changer for our projects.",
        date: "2024-03-08"
      }
    ],
    formFields: [
      {
        id: "duration",
        label: "Training Duration",
        type: "select",
        options: ["1 Week Remote ($6,000)", "2 Weeks Remote ($10,000)", "1 Week In-Person ($7,000)", "2 Weeks In-Person ($11,000)"],
        required: true
      },
      {
        id: "current-usage",
        label: "Current ACC Usage",
        type: "select",
        options: ["Not using", "Basic usage", "Regular usage"],
        required: true
      },
      {
        id: "participant-count",
        label: "Number of Participants",
        type: "text",
        required: true
      }
    ]
  },
  {
    id: "inventor-training",
    category: "Training",
    name: "Inventor Training",
    shortDescription: "3D mechanical design and engineering",
    description: "Professional training in Autodesk Inventor for mechanical design, assemblies, and engineering documentation. Perfect for MEP contractors and manufacturers. Pricing: $6,000 for 1 week remote, $10,000 for 2 weeks remote. Add $1,000 for in-person delivery. Plus 8% tax.",
    startingPrice: 6000,
    image: "inventor",
    features: [
      "Parametric modeling",
      "Assembly design",
      "Drawing production",
      "Simulation basics",
      "Manufacturing focus"
    ],
    deliverables: [
      "Training Materials",
      "Practice Models",
      "Template Files",
      "Video Recordings",
      "Certificate of Completion"
    ],
    reviews: [
      {
        id: "r12",
        author: "Kevin Garcia",
        rating: 5,
        comment: "Great for our MEP fabrication team. Practical, real-world examples.",
        date: "2024-01-30"
      }
    ],
    formFields: [
      {
        id: "duration",
        label: "Training Duration",
        type: "select",
        options: ["1 Week Remote ($6,000)", "2 Weeks Remote ($10,000)", "1 Week In-Person ($7,000)", "2 Weeks In-Person ($11,000)"],
        required: true
      },
      {
        id: "skill-level",
        label: "Current Skill Level",
        type: "select",
        options: ["Beginner", "Intermediate", "Advanced"],
        required: true
      },
      {
        id: "participant-count",
        label: "Number of Participants",
        type: "text",
        required: true
      }
    ]
  },
  {
    id: "solidworks-training",
    category: "Training",
    name: "SolidWorks Training",
    shortDescription: "Professional SolidWorks CAD training",
    description: "Comprehensive SolidWorks training covering part modeling, assemblies, drawings, and design workflows. Industry-standard training for engineering and manufacturing. Pricing: $6,000 for 1 week remote, $10,000 for 2 weeks remote. Add $1,000 for in-person delivery. Plus 8% tax.",
    startingPrice: 6000,
    image: "solidworks",
    features: [
      "Part & assembly modeling",
      "Technical drawings",
      "Design validation",
      "Sheet metal",
      "Weldments"
    ],
    deliverables: [
      "Training Materials",
      "Exercise Files",
      "Template Library",
      "Video Tutorials",
      "Certificate of Completion"
    ],
    reviews: [
      {
        id: "r13",
        author: "Rachel Kim",
        rating: 5,
        comment: "Comprehensive training that covered everything we needed. Highly recommend.",
        date: "2024-02-22"
      }
    ],
    formFields: [
      {
        id: "duration",
        label: "Training Duration",
        type: "select",
        options: ["1 Week Remote ($6,000)", "2 Weeks Remote ($10,000)", "1 Week In-Person ($7,000)", "2 Weeks In-Person ($11,000)"],
        required: true
      },
      {
        id: "skill-level",
        label: "Current Skill Level",
        type: "select",
        options: ["Beginner", "Intermediate", "Advanced"],
        required: true
      },
      {
        id: "participant-count",
        label: "Number of Participants",
        type: "text",
        required: true
      }
    ]
  },

  // Custom
  {
    id: "custom-services",
    category: "Custom",
    name: "Custom Services",
    shortDescription: "Describe your unique project needs",
    description: "Have a unique project or requirement not listed? Tell us what you need and we'll work with you to create a custom solution tailored to your specific needs.",
    startingPrice: 0,
    image: "custom",
    features: [
      "Flexible solutions",
      "Custom pricing",
      "Tailored approach",
      "Expert consultation",
      "Any scale project"
    ],
    deliverables: [],
    reviews: [],
    formFields: []
  }
];
