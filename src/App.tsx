import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import Capabilities from "./pages/Capabilities";
import CapabilityDetail from "./pages/CapabilityDetail";
import Projects from "./pages/Projects";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Shop from "./pages/Shop";
import ScanarLegacy from "./pages/ScanarLegacy";
import Privacy from "./pages/Privacy";
import NotFound from "./pages/NotFound";
import V2Home from "./pages/v2/V2Home";
import Configurator from "./pages/v2/Configurator";
import CampaignLanding from "./pages/v2/CampaignLanding";
import { CAMPAIGNS } from "./config/campaigns";
import AdminLogin from "./pages/admin/AdminLogin";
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
import PermitIntelligence from "./pages/admin/PermitIntelligence";
import FederalProcurement from "./pages/admin/FederalProcurement";
import RecoveryIntelligence from "./pages/admin/Recovery";
import CompoundEvidence from "./pages/admin/CompoundEvidence";
import Territories from "./pages/admin/Territories";
import WorkQueue from "./pages/admin/WorkQueue";
import Performance from "./pages/admin/Performance";
import EntityBrowser, { PropertyDetail, ProjectEntityDetail, CompanyEntityDetail, EventEntityDetail } from "./pages/admin/Entities";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <Toaster />
    <Sonner />
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/capabilities" element={<Capabilities />} />
        <Route path="/capabilities/:slug" element={<CapabilityDetail />} />
        <Route path="/services" element={<Navigate to="/capabilities" replace />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/scanar" element={<ScanarLegacy />} />
        <Route path="/privacy" element={<Privacy />} />

        {/* New experience — under review, not yet replacing the live site */}
        <Route path="/v2" element={<V2Home />} />
        <Route path="/v2/scan" element={<Configurator />} />

        {/* Campaign landing pages — one shared template driven by campaign config */}
        {CAMPAIGNS.map((c) => (
          <Route key={c.slug} path={`/${c.slug}`} element={<CampaignLanding campaign={c} />} />
        ))}

        {/* Internal admin hub */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<Dashboard />} />
        <Route path="/admin/queue" element={<WorkQueue />} />
        <Route path="/admin/performance" element={<Performance />} />
        <Route path="/admin/leads" element={<Leads />} />
        <Route path="/admin/leads/:id" element={<LeadDetail />} />
        <Route path="/admin/quotes" element={<Quotes />} />
        <Route path="/admin/active" element={<Active />} />
        <Route path="/admin/issues" element={<Issues />} />
        <Route path="/admin/opportunities" element={<Opportunities />} />
        <Route path="/admin/opportunities/import" element={<OpportunityImport />} />
        <Route path="/admin/opportunities/:id" element={<OpportunityDetail />} />
        <Route path="/admin/outreach" element={<OpportunityOutreach />} />
        <Route path="/admin/permits" element={<PermitIntelligence />} />
        <Route path="/admin/federal" element={<FederalProcurement />} />
        <Route path="/admin/recovery" element={<RecoveryIntelligence />} />
        <Route path="/admin/compound" element={<CompoundEvidence />} />
        <Route path="/admin/territories" element={<Territories />} />
        <Route path="/admin/entities" element={<EntityBrowser />} />
        <Route path="/admin/entities/property/:id" element={<PropertyDetail />} />
        <Route path="/admin/entities/project/:id" element={<ProjectEntityDetail />} />
        <Route path="/admin/entities/company/:id" element={<CompanyEntityDetail />} />
        <Route path="/admin/entities/event/:id" element={<EventEntityDetail />} />
        <Route path="/admin/proposal" element={<ProposalPreview />} />
        <Route path="/admin/invoice" element={<InvoicePreview />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>

    </BrowserRouter>
  </QueryClientProvider>
);

export default App;