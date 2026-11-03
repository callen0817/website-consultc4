import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import CapabilityDetail from "./pages/CapabilityDetail";
import Shop from "./pages/Shop";
import ScanarLegacy from "./pages/ScanarLegacy";
import Privacy from "./pages/Privacy";
import { GlobalSeo } from "./seo/Seo";
import { ServicesIndex, ServicePage, RemotePage, LocationsIndex, LocationPage, ProjectPage, ResourcesIndex, ResourcePage, BrandedNotFound } from "./pages/seo/SeoPages";
import { PortfolioCapturePage, ProgressCapturePage } from "./pages/seo/ProgramPages";
import SeoAdmin from "./pages/admin/SeoAdmin";
import Users from "./pages/admin/Users";
import V2Home from "./pages/v2/V2Home";
import V2Work from "./pages/v2/V2Work";
import V2Capabilities from "./pages/v2/V2Capabilities";
import V2About from "./pages/v2/V2About";
import V2Contact from "./pages/v2/V2Contact";
import Configurator from "./pages/v2/Configurator";
import CampaignLanding from "./pages/v2/CampaignLanding";
import { CAMPAIGNS } from "./config/campaigns";
import AdminLogin from "./pages/admin/AdminLogin";
import { ResearchList, ResearchDetail } from "./pages/research/Research";
import Dashboard from "./pages/admin/Dashboard";
import Leads from "./pages/admin/Leads";
import LeadDetail from "./pages/admin/LeadDetail";
import { Quotes, Active, Issues } from "./pages/admin/AdminLists";
import ProposalPreview from "./pages/admin/ProposalPreview";
import InvoicePreview from "./pages/admin/InvoicePreview";
import Opportunities from "./pages/admin/Opportunities";
import OpportunityDetail from "./pages/admin/OpportunityDetail";
import OpportunityImport from "./pages/admin/OpportunityImport";
import OpportunityOutreach from "./pages/admin/OpportunityOutreach";
import ContactReview from "./pages/admin/ContactReview";
import CompoundEvidence from "./pages/admin/CompoundEvidence";
import Territories from "./pages/admin/Territories";
import WorkQueue from "./pages/admin/WorkQueue";
import Performance from "./pages/admin/Performance";
import SourceHealth from "./pages/admin/SourceHealth";
import EntityBrowser, { PropertyDetail, ProjectEntityDetail, CompanyEntityDetail, EventEntityDetail } from "./pages/admin/Entities";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <Toaster />
    <Sonner />
    <BrowserRouter>
      <Routes>
        {/* Canonical public site */}
        <Route path="/" element={<V2Home />} />
        <Route path="/scan" element={<Configurator />} />
        <Route path="/work" element={<V2Work />} />
        <Route path="/capabilities" element={<V2Capabilities />} />
        <Route path="/capabilities/:slug" element={<CapabilityDetail />} />
        <Route path="/about" element={<V2About />} />
        <Route path="/contact" element={<V2Contact />} />
        <Route path="/privacy" element={<Privacy />} />

        {/* Legacy / redirects */}
        <Route path="/v2" element={<Navigate to="/" replace />} />
        <Route path="/v2/scan" element={<Navigate to="/scan" replace />} />
        <Route path="/projects" element={<Navigate to="/work" replace />} />
        <Route path="/services" element={<ServicesIndex />} />
        <Route path="/services/portfolio-capture" element={<PortfolioCapturePage />} />
        <Route path="/services/progress-capture" element={<ProgressCapturePage />} />
        <Route path="/services/point-cloud-to-bim" element={<Navigate to="/services/scan-to-bim" replace />} />
        <Route path="/services/point-cloud-to-cad" element={<Navigate to="/services/scan-to-cad" replace />} />
        <Route path="/services/lidar-scanning" element={<Navigate to="/services/3d-laser-scanning" replace />} />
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
        <Route path="/insights" element={<Navigate to="/resources" replace />} />
        <Route path="/deployments" element={<Navigate to="/work" replace />} />
        <Route path="/v2/work" element={<Navigate to="/work" replace />} />
        <Route path="/v2/about" element={<Navigate to="/about" replace />} />
        <Route path="/v2/contact" element={<Navigate to="/contact" replace />} />
        <Route path="/v2/capabilities" element={<Navigate to="/capabilities" replace />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/scanar" element={<ScanarLegacy />} />

        {/* Campaign landing pages — one shared template driven by campaign config */}
        {CAMPAIGNS.map((c) => (
          <Route key={c.slug} path={`/${c.slug}`} element={<CampaignLanding campaign={c} />} />
        ))}

        {/* Internal admin hub */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/research" element={<ResearchList />} />
        <Route path="/research/:id" element={<ResearchDetail />} />
        <Route path="/admin" element={<Dashboard />} />
        <Route path="/admin/queue" element={<WorkQueue />} />
        <Route path="/admin/performance" element={<Performance />} />
        <Route path="/admin/sources" element={<SourceHealth />} />
        <Route path="/admin/seo" element={<SeoAdmin />} />
        <Route path="/admin/users" element={<Users />} />
        <Route path="/admin/leads" element={<Leads />} />
        <Route path="/admin/projects" element={<Leads />} />
        <Route path="/admin/leads/:id" element={<LeadDetail />} />
        <Route path="/admin/quotes" element={<Quotes />} />
        <Route path="/admin/active" element={<Active />} />
        <Route path="/admin/issues" element={<Issues />} />
        <Route path="/admin/opportunities" element={<Opportunities />} />
        <Route path="/admin/opportunities/import" element={<OpportunityImport />} />
        <Route path="/admin/opportunities/:id" element={<OpportunityDetail />} />
        <Route path="/admin/outreach" element={<OpportunityOutreach />} />
        <Route path="/admin/contacts" element={<ContactReview />} />
        <Route path="/admin/permits" element={<Navigate to="/admin/opportunities?category=permits" replace />} />
        <Route path="/admin/federal" element={<Navigate to="/admin/opportunities?category=federal" replace />} />
        <Route path="/admin/recovery" element={<Navigate to="/admin/opportunities?category=recovery" replace />} />
        <Route path="/admin/compound" element={<CompoundEvidence />} />
        <Route path="/admin/territories" element={<Territories />} />
        <Route path="/admin/entities" element={<EntityBrowser />} />
        <Route path="/admin/entities/property/:id" element={<PropertyDetail />} />
        <Route path="/admin/entities/project/:id" element={<ProjectEntityDetail />} />
        <Route path="/admin/entities/company/:id" element={<CompanyEntityDetail />} />
        <Route path="/admin/entities/event/:id" element={<EventEntityDetail />} />
        <Route path="/admin/proposal" element={<ProposalPreview />} />
        <Route path="/admin/templates" element={<ProposalPreview />} />
        <Route path="/admin/invoice" element={<InvoicePreview />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<BrandedNotFound />} />
      </Routes>
      <GlobalSeo />

    </BrowserRouter>
  </QueryClientProvider>
);

export default App;