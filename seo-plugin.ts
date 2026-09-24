/**
 * Build-time SEO: generates sitemap.xml from the SEO registry and writes a
 * per-route index.html with the correct title, description, canonical and
 * Open Graph tags, so crawlers see route-specific metadata before JS runs.
 */
import fs from "fs";
import path from "path";
import type { Plugin } from "vite";
import { SEO_ROUTES, SITE } from "./src/seo/content";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const url = (p: string) => `${SITE}${p === "/" ? "/" : p}`;

export const sitemapXml = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  SEO_ROUTES.map((r) => `  <url>\n    <loc>${url(r.path)}</loc>\n    <lastmod>${r.lastmod}</lastmod>\n    <priority>${r.priority.toFixed(1)}</priority>\n  </url>`).join("\n") +
  `\n</urlset>\n`;

const headFor = (html: string, r: (typeof SEO_ROUTES)[number]) => {
  const u = url(r.path);
  const t = esc(r.title), d = esc(r.description);
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${t}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${d}" />\n    <link rel="canonical" href="${u}" />`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${t}" />`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${d}" />`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${u}" />`)
    .replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${t}" />`)
    .replace(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${d}" />`);
};

export const seoPlugin = (): Plugin => {
  let outDir = "dist";
  return {
    name: "c4-seo",
    configResolved(c) { outDir = c.build.outDir; },
    configureServer(server) {
      server.middlewares.use("/sitemap.xml", (_req, res) => {
        res.setHeader("Content-Type", "application/xml");
        res.end(sitemapXml());
      });
    },
    closeBundle() {
      const root = path.resolve(outDir);
      const indexPath = path.join(root, "index.html");
      if (!fs.existsSync(indexPath)) return;
      fs.writeFileSync(path.join(root, "sitemap.xml"), sitemapXml());
      const base = fs.readFileSync(indexPath, "utf8");
      for (const r of SEO_ROUTES) {
        const html = headFor(base, r);
        if (r.path === "/") { fs.writeFileSync(indexPath, html); continue; }
        const dir = path.join(root, r.path);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), html);
      }
    },
  };
};
