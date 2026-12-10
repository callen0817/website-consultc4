/**
 * Build-time SEO & SSR prerendering:
 * 1. Generates sitemap.xml from the canonical SEO registry (SEO_ROUTES only).
 * 2. Runs a fast in-memory/temp Vite SSR pass over `src/seo/entry-server.tsx`
 *    and renders every public route (41 indexable + non-indexed public routes)
 *    to full static HTML with complete body copy, internal links, route-specific
 *    title/description/canonical/OG/Twitter tags, and JSON-LD before JS runs.
 * 3. Emits static canonical redirect HTML files for legacy URLs so crawlers
 *    discover canonical targets without duplicating entries in sitemap.xml.
 */
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { build as viteBuild, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import { LEGACY_REDIRECTS, PUBLIC_NOINDEX_PATHS, SEO_ROUTES, SITE } from "./src/seo/content";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const url = (p: string) => `${SITE}${p === "/" ? "/" : p}`;

export const sitemapXml = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  SEO_ROUTES.map(
    (r) =>
      `  <url>\n    <loc>${url(r.path)}</loc>\n    <lastmod>${r.lastmod}</lastmod>\n    <priority>${r.priority.toFixed(1)}</priority>\n  </url>`,
  ).join("\n") +
  `\n</urlset>\n`;

interface PrerenderResult {
  html: string;
  head: {
    title: string;
    meta: string;
    link: string;
    script: string;
  };
}

const injectPrerendered = (template: string, routePath: string, rendered: PrerenderResult) => {
  const headParts = [rendered.head.title, rendered.head.meta, rendered.head.link, rendered.head.script]
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n    ");

  let doc = template;
  if (headParts) {
    if (/<!--seo-head-start-->[\s\S]*?<!--seo-head-end-->/.test(doc)) {
      doc = doc.replace(/<!--seo-head-start-->[\s\S]*?<!--seo-head-end-->/, headParts);
    } else {
      doc = doc.replace("</head>", `    ${headParts}\n  </head>`);
    }
  }

  return doc.replace(
    /<div id="root"><\/div>/,
    `<div id="root" data-prerendered-path="${esc(routePath)}">${rendered.html}</div>`,
  );
};

const redirectHtml = (target: string) => {
  const canonical = url(target);
  const safeTarget = esc(target);
  const safeCanonical = esc(canonical);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#121212" />
    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <title>Redirecting… | C4 Consulting</title>
    <meta name="robots" content="noindex,follow" />
    <link rel="canonical" href="${safeCanonical}" />
    <meta http-equiv="refresh" content="0; url=${safeTarget}" />
  </head>
  <body>
    <p>Redirecting to <a href="${safeTarget}">${safeCanonical}</a>…</p>
    <script>window.location.replace(${JSON.stringify(target)} + window.location.search + window.location.hash);</script>
  </body>
</html>
`;
};

const writeRouteFile = (outRoot: string, routePath: string, html: string) => {
  if (routePath === "/") {
    fs.writeFileSync(path.join(outRoot, "index.html"), html);
    return;
  }
  const rel = routePath.replace(/^\/+/, "");
  // Emit both `<route>.html` (clean URLs without trailing slash on static hosts
  // like Cloudflare Pages, Netlify, Vercel, and Vite preview) and
  // `<route>/index.html` (directory index / trailing-slash requests).
  const flatFile = path.join(outRoot, `${rel}.html`);
  fs.mkdirSync(path.dirname(flatFile), { recursive: true });
  fs.writeFileSync(flatFile, html);

  const dir = path.join(outRoot, rel);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
};

export const seoPlugin = (): Plugin => {
  let outDir = "dist";
  let projectRoot = process.cwd();
  let isSsr = false;
  let isBuild = false;

  return {
    name: "c4-seo",
    configResolved(c) {
      outDir = c.build.outDir;
      projectRoot = c.root;
      isSsr = Boolean(c.build.ssr);
      isBuild = c.command === "build";
    },
    configureServer(server) {
      server.middlewares.use("/sitemap.xml", (_req, res) => {
        res.setHeader("Content-Type", "application/xml");
        res.end(sitemapXml());
      });
    },
    async closeBundle() {
      if (!isBuild || isSsr) return;

      const outRoot = path.resolve(projectRoot, outDir);
      const indexPath = path.join(outRoot, "index.html");
      if (!fs.existsSync(indexPath)) return;

      // 1. Write canonical sitemap.xml (SEO_ROUTES only).
      fs.writeFileSync(path.join(outRoot, "sitemap.xml"), sitemapXml());

      const template = fs.readFileSync(indexPath, "utf8");
      const tmpSsrDir = path.join(projectRoot, "node_modules", `.c4-ssr-${Date.now()}`);
      fs.mkdirSync(tmpSsrDir, { recursive: true });

      try {
        // 2. Build SSR renderer using the exact same Vite asset hashing & aliases,
        //    stubbing Supabase so build-time prerendering requires no runtime secrets.
        await viteBuild({
          configFile: false,
          root: projectRoot,
          logLevel: "warn",
          plugins: [react()],
          resolve: {
            alias: [
              {
                find: "@/integrations/supabase/client",
                replacement: path.resolve(projectRoot, "src/seo/supabase-ssr-stub.ts"),
              },
              {
                find: "@",
                replacement: path.resolve(projectRoot, "src"),
              },
            ],
          },
          ssr: {
            noExternal: ["react-helmet-async"],
          },
          build: {
            ssr: path.resolve(projectRoot, "src/seo/entry-server.tsx"),
            outDir: tmpSsrDir,
            emptyOutDir: true,
            ssrEmitAssets: false,
            rollupOptions: {
              output: {
                format: "esm",
                entryFileNames: "entry-server.mjs",
              },
            },
          },
        });

        const serverEntryUrl = `${pathToFileURL(path.join(tmpSsrDir, "entry-server.mjs")).href}?t=${Date.now()}`;
        const mod = (await import(serverEntryUrl)) as { renderRoute: (p: string) => PrerenderResult };

        // 3. Prerender all indexable canonical routes AND non-indexed public routes.
        const routesToPrerender = [
          ...SEO_ROUTES.map((r) => r.path),
          ...PUBLIC_NOINDEX_PATHS,
        ];

        for (const routePath of routesToPrerender) {
          const rendered = mod.renderRoute(routePath);
          const html = injectPrerendered(template, routePath, rendered);
          writeRouteFile(outRoot, routePath, html);
        }

        // 4. Write static canonical redirect pages for legacy URLs.
        const redirectEntries = Object.entries(LEGACY_REDIRECTS);
        for (const [from, to] of redirectEntries) {
          writeRouteFile(outRoot, from, redirectHtml(to));
        }

        console.log(
          `[c4-seo] Prerendered ${routesToPrerender.length} routes (${SEO_ROUTES.length} indexed + ${PUBLIC_NOINDEX_PATHS.length} noindex), ${redirectEntries.length} legacy redirects, and sitemap.xml`,
        );
      } finally {
        fs.rmSync(tmpSsrDir, { recursive: true, force: true });
      }
    },
  };
};
