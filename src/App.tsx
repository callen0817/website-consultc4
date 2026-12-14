import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { GlobalSeo } from "./seo/Seo";
import { renderPublicRoutes } from "./seo/publicRoutes";
import { BrandedNotFound } from "./pages/seo/SeoPages";
import SeoAdmin from "./pages/admin/SeoAdmin";
import { Assignments } from "./pages/admin/ProjectTeam";
import Users from "./pages/admin/Users";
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
import OutreachResponses from "./pages/admin/OutreachResponses";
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
        {renderPublicRoutes()}

        {/* Internal admin hub */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/assignments" element={<Assignments />} />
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
        <Route path="/admin/responses" element={<OutreachResponses />} />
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
