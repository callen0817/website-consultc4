import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation, useNavigate } from "react-router-dom";
import {
  SITE,
  BRAND,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  SERVICES,
  REMOTE,
  CASE_STUDIES,
  findRoute,
  NOINDEX_PREFIXES,
} from "./content";
import { IMAGES } from "./images";
import { CAMPAIGNS } from "@/config/campaigns";
import { capabilities } from "@/data/capabilities";
import { deployments } from "@/data/deployments";

const isNoindex = (p: string) =>
  NOINDEX_PREFIXES.some((x) => p === x || p.startsWith(`${x}/`)) || CAMPAIGNS.some((c) => p === `/${c.slug}`);

export const absoluteUrl = (pathOrUrl: string) =>
  /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : `${SITE}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;

const imageForRoute = (path: string): { url: string; alt: string; width?: string; height?: string } => {
  const service = [...SERVICES, ...REMOTE].find((s) => s.path === path);
  if (service) return { url: absoluteUrl(IMAGES[service.image]), alt: service.imageAlt };

  if (path === "/services/portfolio-capture") {
    return { url: absoluteUrl(IMAGES.building), alt: "Commercial building documented with a measured reality-capture overlay" };
  }
  if (path === "/services/progress-capture") {
    return { url: absoluteUrl(IMAGES.site), alt: "Aerial view of an active construction site" };
  }

  const cs = CASE_STUDIES.find((c) => c.path === path);
  if (cs) {
    const dep = deployments.find((d) => d.id === cs.deploymentId);
    if (dep?.image) return { url: absoluteUrl(dep.image), alt: dep.alt ?? dep.name };
  }

  if (path.startsWith("/capabilities/")) {
    const cap = capabilities.find((c) => `/capabilities/${c.slug}` === path);
    if (cap?.image) return { url: absoluteUrl(cap.image), alt: cap.alt };
  }

  return { url: DEFAULT_OG_IMAGE, alt: DEFAULT_OG_IMAGE_ALT, width: "1200", height: "630" };
};

export interface SeoMetaProps {
  title: string;
  description: string;
  path?: string;
  noindex?: boolean;
  type?: "website" | "article";
  image?: string;
  imageAlt?: string;
  imageWidth?: string;
  imageHeight?: string;
}

/**
 * Reusable head metadata block for non-registry pages (campaigns, /scan, legacy
 * pages, 404) so every shareable link gets complete title, description, OG and
 * Twitter tags matching the site-wide schema.
 */
export const SeoMeta = ({
  title,
  description,
  path,
  noindex = false,
  type = "website",
  image,
  imageAlt,
  imageWidth,
  imageHeight,
}: SeoMetaProps) => {
  const url = path ? `${SITE}${path === "/" ? "/" : path}` : undefined;
  const imgUrl = image ? absoluteUrl(image) : DEFAULT_OG_IMAGE;
  const imgAlt = imageAlt ?? DEFAULT_OG_IMAGE_ALT;
  const isDefault = !image;
  const width = imageWidth ?? (isDefault ? "1200" : undefined);
  const height = imageHeight ?? (isDefault ? "630" : undefined);

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      {url && <link rel="canonical" href={url} />}
      <meta name="robots" content={noindex ? "noindex,follow" : "index,follow"} />
      <meta property="og:type" content={type} />
      <meta property="og:locale" content="en_US" />
      <meta property="og:site_name" content={BRAND} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      {url && <meta property="og:url" content={url} />}
      <meta property="og:image" content={imgUrl} />
      {width && <meta property="og:image:width" content={width} />}
      {height && <meta property="og:image:height" content={height} />}
      <meta property="og:image:alt" content={imgAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imgUrl} />
      <meta name="twitter:image:alt" content={imgAlt} />
    </Helmet>
  );
};

/**
 * Site-wide head manager: title, description, self-referencing canonical,
 * Open Graph, Twitter Card and robots, all driven by the SEO registry. Also
 * normalizes trailing slashes so each page has one URL.
 */
export const GlobalSeo = () => {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (pathname.length > 1 && pathname.endsWith("/")) {
      navigate(pathname.replace(/\/+$/, "") + search + hash, { replace: true });
    }
  }, [pathname, search, hash, navigate]);

  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const route = findRoute(normalized);
  if (route) {
    const img = imageForRoute(route.path);
    return (
      <SeoMeta
        title={route.title}
        description={route.description}
        path={route.path}
        type={route.section === "resource" ? "article" : "website"}
        image={img.url}
        imageAlt={img.alt}
        imageWidth={img.width}
        imageHeight={img.height}
      />
    );
  }
  if (isNoindex(normalized)) {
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
