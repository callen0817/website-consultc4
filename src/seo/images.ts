import interior from "@/assets/capture-interior.jpg";
import building from "@/assets/capture-building.jpg";
import facade from "@/assets/capture-facade.jpg";
import roof from "@/assets/capture-roof.jpg";
import site from "@/assets/capture-site.jpg";
import landscape from "@/assets/capture-landscape.jpg";
import infrastructure from "@/assets/capture-infrastructure.jpg";
import industrial from "@/assets/capture-industrial.jpg";
import scanToBim from "@/assets/campaign-scan-to-bim.jpg";
import lidar from "@/assets/campaign-lidar.jpg";
import matterport from "@/assets/service-matterport-tour.jpg";
import scanToCad from "@/assets/service-scan-to-cad.jpg";
import asBuilt from "@/assets/service-as-built.jpg";
import drone from "@/assets/campaign-drone.jpg";
import existing from "@/assets/campaign-existing-conditions.jpg";
import bimModel from "@/assets/service-bim-model.jpg";
import documentation from "@/assets/service-documentation.jpg";
import pointcloud from "@/assets/hero-pointcloud.jpg";
import type { ImageKey } from "./content";

export const IMAGES: Record<ImageKey, string> = {
  interior, building, facade, roof, site, landscape, infrastructure, industrial,
  scanToCad, asBuilt, scanToBim, lidar, matterport, drone, existing, bimModel, documentation, pointcloud,
};
