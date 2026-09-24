import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation, useNavigate } from "react-router-dom";
import { SITE, BRAND, findRoute, NOINDEX_PREFIXES } from "./content";
import { CAMPAIGNS } from "@/config/campaigns";

const isNoindex = (p: string) =>
  NOINDEX_PREFIXES.some((x) => p === x || p.startsWith(`${x}/`)) || CAMPAIGNS.some((c) => p === `/${c.slug}`);

/**
 * Site-wide head manager: title, description, self-referencing canonical,
 * Open Graph and robots, all driven by the SEO registry. Also normalizes
 * trailing slashes so each page has one URL.
 */
export const GlobalSeo = () => {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (pathname.length > 1 && pathname.endsWith("/")) {
      navigate(pathname.replace(/\/+$/, "") + search + hash, { replace: true });
    }
  }, [pathname, search, hash, navigate]);

  const route = findRoute(pathname);
  if (route) {
    const url = `${SITE}${route.path === "/" ? "/" : route.path}`;
    return (
      <Helmet>
        <title>{route.title}</title>
        <meta name="description" content={route.description} />
        <link rel="canonical" href={url} />
        <meta name="robots" content="index,follow" />
        <meta property="og:title" content={route.title} />
        <meta property="og:description" content={route.description} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content={route.section === "resource" ? "article" : "website"} />
        <meta name="twitter:title" content={route.title} />
        <meta name="twitter:description" content={route.description} />
      </Helmet>
    );
  }
  if (isNoindex(pathname)) {
    return (
      <Helmet>
        <meta name="robots" content="noindex,follow" />
      </Helmet>
    );
  }
  return null;
};

export const JsonLd = ({ data }: { data: object | object[] }) => (
  <Helmet>
    <script type="application/ld+json">{JSON.stringify(data)}</script>
  </Helmet>
);

export const breadcrumb = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: it.name,
    item: `${SITE}${it.path}`,
  })),
});

export const provider = { "@type": "Organization", name: BRAND, url: SITE };
