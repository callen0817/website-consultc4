/**
 * Shared public route definitions used by both `src/App.tsx` (browser) and
 * `src/seo/entry-server.tsx` (build-time SSR prerendering) so every public page
 * renders identically on the server and during client hydration.
 */
import { Route, Navigate } from "react-router-dom";
import CapabilityDetail from "@/pages/CapabilityDetail";
import Shop from "@/pages/Shop";
import ScanarLegacy from "@/pages/ScanarLegacy";
import Privacy from "@/pages/Privacy";
import {
  ServicesIndex,
  ServicePage,
  RemotePage,
  LocationsIndex,
  LocationPage,
  ProjectPage,
  ResourcesIndex,
  ResourcePage,
} from "@/pages/seo/SeoPages";
import { PortfolioCapturePage, ProgressCapturePage } from "@/pages/seo/ProgramPages";
import V2Home from "@/pages/v2/V2Home";
import V2Work from "@/pages/v2/V2Work";
import V2Capabilities from "@/pages/v2/V2Capabilities";
import V2About from "@/pages/v2/V2About";
import V2Contact from "@/pages/v2/V2Contact";
import ProjectExplorer from "@/pages/v2/ProjectExplorer";
import CampaignLanding from "@/pages/v2/CampaignLanding";
import { CAMPAIGNS } from "@/config/campaigns";
import { LEGACY_REDIRECTS } from "./content";

export const renderPublicRoutes = () => (
  <>
    {/* Canonical public site */}
    <Route path="/" element={<V2Home />} />
    <Route path="/scan" element={<ProjectExplorer estimate />} />
    <Route path="/projects" element={<ProjectExplorer />} />
    <Route path="/work" element={<V2Work />} />
    <Route path="/capabilities" element={<V2Capabilities />} />
    <Route path="/capabilities/:slug" element={<CapabilityDetail />} />
    <Route path="/about" element={<V2About />} />
    <Route path="/contact" element={<V2Contact />} />
    <Route path="/privacy" element={<Privacy />} />

    {/* Services, remote BIM, locations, case studies, resources */}
    <Route path="/services" element={<ServicesIndex />} />
    <Route path="/services/portfolio-capture" element={<PortfolioCapturePage />} />
    <Route path="/services/progress-capture" element={<ProgressCapturePage />} />
    <Route path="/services/:slug" element={<ServicePage />} />
    <Route path="/remote-bim" element={<RemotePage slug="remote-bim" />} />
    <Route path="/remote-scan-to-bim" element={<RemotePage slug="remote-scan-to-bim" />} />
    <Route path="/remote-point-cloud-to-bim" element={<RemotePage slug="remote-point-cloud-to-bim" />} />
    <Route path="/remote-point-cloud-to-cad" element={<RemotePage slug="remote-point-cloud-to-cad" />} />
    <Route path="/locations" element={<LocationsIndex />} />
    <Route path="/locations/:slug" element={<LocationPage />} />
    <Route path="/projects/:slug" element={<ProjectPage />} />
    <Route path="/resources" element={<ResourcesIndex />} />
    <Route path="/resources/:slug" element={<ResourcePage />} />

    {/* Legacy URL redirects */}
    {Object.entries(LEGACY_REDIRECTS).map(([from, to]) => (
      <Route key={from} path={from} element={<Navigate to={to} replace />} />
    ))}

    {/* Non-indexed legacy & catalog pages */}
    <Route path="/shop" element={<Shop />} />
    <Route path="/scanar" element={<ScanarLegacy />} />

    {/* Campaign landing pages — one shared template driven by campaign config */}
    {CAMPAIGNS.map((c) => (
      <Route key={c.slug} path={`/${c.slug}`} element={<CampaignLanding campaign={c} />} />
    ))}
  </>
);
