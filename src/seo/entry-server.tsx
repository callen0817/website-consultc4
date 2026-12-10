/**
 * Build-time SSR renderer invoked by `seo-plugin.ts` during `vite build`.
 * Renders each public route to full static HTML plus its Helmet head tags
 * (title, description, canonical, robots, Open Graph, Twitter, JSON-LD) so
 * crawlers receive complete page copy and metadata before JavaScript runs.
 */
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider, type HelmetServerState } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { BrandedNotFound } from "@/pages/seo/SeoPages";
import { GlobalSeo } from "./Seo";
import { renderPublicRoutes } from "./publicRoutes";

export interface PrerenderResult {
  html: string;
  head: {
    title: string;
    meta: string;
    link: string;
    script: string;
  };
}

export function renderRoute(routePath: string): PrerenderResult {
  const queryClient = new QueryClient();
  const helmetContext: { helmet?: HelmetServerState } = {};

  const html = renderToString(
    <HelmetProvider context={helmetContext}>
      <QueryClientProvider client={queryClient}>
        <Toaster />
        <Sonner />
        <StaticRouter location={routePath}>
          <Routes>
            {renderPublicRoutes()}
            <Route path="*" element={<BrandedNotFound />} />
          </Routes>
          <GlobalSeo />
        </StaticRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );

  const { helmet } = helmetContext;
  return {
    html,
    head: {
      title: helmet?.title.toString() ?? "",
      meta: helmet?.meta.toString() ?? "",
      link: helmet?.link.toString() ?? "",
      script: helmet?.script.toString() ?? "",
    },
  };
}
