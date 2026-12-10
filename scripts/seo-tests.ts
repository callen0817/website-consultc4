/**
 * Build-time SEO & prerender verification — run after `bun run build`:
 *   bun scripts/seo-tests.ts
 *
 * Verifies every indexable route, non-indexed public route, legacy redirect,
 * sitemap.xml, robots.txt, favicon suite, OG/Twitter metadata, JSON-LD,
 * pre-rendered body text, asset references, and internal links.
 */
import fs from "fs";
import path from "path";
import { LEGACY_REDIRECTS, PUBLIC_NOINDEX_PATHS, SEO_ROUTES, SITE } from "../src/seo/content";

const DIST = path.resolve("dist");

let pass = 0;
let fail = 0;

const check = (name: string, ok: boolean, detail = "") => {
  if (ok) {
    pass++;
  } else {
    fail++;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
};

const htmlPathFor = (routePath: string) =>
  routePath === "/" ? path.join(DIST, "index.html") : path.join(DIST, routePath.replace(/^\/+/, ""), "index.html");

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");

const getAll = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => decodeEntities(m[1]));

const rootBodyText = (html: string) => {
  const m = html.match(/<div id="root"[^>]*>([\s\S]*?)<\/div>\s*<\/body>/);
  if (!m) return "";
  return m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
};

// 1. Required static assets (favicons, manifest, og-image, robots, sitemap)
const requiredFiles = [
  "favicon.ico",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "favicon-48x48.png",
  "favicon-192x192.png",
  "favicon-512x512.png",
  "apple-touch-icon.png",
  "site.webmanifest",
  "og-image.jpg",
  "robots.txt",
  "sitemap.xml",
];
for (const f of requiredFiles) {
  const full = path.join(DIST, f);
  check(`static asset exists: ${f}`, fs.existsSync(full) && fs.statSync(full).size > 0);
}

// 2. Verify favicon.ico is a real multi-size ICO (header 00 00 01 00, >= 3 images)
const icoBuf = fs.readFileSync(path.join(DIST, "favicon.ico"));
const icoHeaderOk = icoBuf.length > 100 && icoBuf.readUInt16LE(0) === 0 && icoBuf.readUInt16LE(2) === 1 && icoBuf.readUInt16LE(4) >= 3;
check("favicon.ico valid multi-size ICO", icoHeaderOk, `count=${icoBuf.readUInt16LE(4)}`);

// 3. Verify sitemap.xml contains ONLY canonical SEO_ROUTES
const sitemap = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
const sitemapLocs = getAll(sitemap, /<loc>([^<]+)<\/loc>/g);
const expectedLocs = SEO_ROUTES.map((r) => `${SITE}${r.path === "/" ? "/" : r.path}`);
check(
  "sitemap.xml count matches SEO_ROUTES",
  sitemapLocs.length === expectedLocs.length,
  `got ${sitemapLocs.length}, expected ${expectedLocs.length}`,
);
check(
  "sitemap.xml URLs match canonical SEO_ROUTES exactly",
  JSON.stringify(sitemapLocs) === JSON.stringify(expectedLocs),
);
for (const noindexPath of [...PUBLIC_NOINDEX_PATHS, ...Object.keys(LEGACY_REDIRECTS)]) {
  check(
    `sitemap.xml excludes ${noindexPath}`,
    !sitemapLocs.includes(`${SITE}${noindexPath}`),
  );
}

// 4. Verify all 44 indexed canonical routes
const seenTitles = new Map<string, string>();
const seenDescs = new Map<string, string>();
const validDestinations = new Set([
  ...SEO_ROUTES.map((r) => r.path),
  ...PUBLIC_NOINDEX_PATHS,
  ...Object.keys(LEGACY_REDIRECTS),
]);
const legacySet = new Set(Object.keys(LEGACY_REDIRECTS));

const flatHtmlPathFor = (routePath: string) =>
  routePath === "/" ? path.join(DIST, "index.html") : path.join(DIST, `${routePath.replace(/^\/+/, "")}.html`);

for (const r of SEO_ROUTES) {
  const file = htmlPathFor(r.path);
  const flatFile = flatHtmlPathFor(r.path);
  check(`file exists: ${r.path}`, fs.existsSync(file));
  if (r.path !== "/") check(`clean-url flat file exists: ${r.path}.html`, fs.existsSync(flatFile));
  if (!fs.existsSync(file)) continue;

  const html = fs.readFileSync(file, "utf8");
  const expectedUrl = `${SITE}${r.path === "/" ? "/" : r.path}`;

  // Pre-rendered body text before JS runs
  const text = rootBodyText(html);
  const words = text ? text.split(" ").length : 0;
  check(`prerendered body text (${r.path})`, words >= 40, `only ${words} words`);
  check(`prerendered path attribute (${r.path})`, html.includes(`data-prerendered-path="${r.path}"`));

  // Exactly one <h1>
  const h1Count = (html.match(/<h1\b/g) ?? []).length;
  check(`single <h1> (${r.path})`, h1Count === 1, `found ${h1Count}`);

  // Single unique title, description, canonical, robots
  const titles = getAll(html, /<title[^>]*>([^<]+)<\/title>/g);
  const descs = getAll(html, /<meta[^>]*name="description"[^>]*content="([^"]*)"/g);
  const canonicals = getAll(html, /<link[^>]*rel="canonical"[^>]*href="([^"]*)"/g);
  const robots = getAll(html, /<meta[^>]*name="robots"[^>]*content="([^"]*)"/g);

  check(`single <title> (${r.path})`, titles.length === 1 && titles[0] === r.title, `got ${JSON.stringify(titles)}`);
  check(`single description (${r.path})`, descs.length === 1 && descs[0] === r.description, `got ${JSON.stringify(descs)}`);
  check(`single self-canonical (${r.path})`, canonicals.length === 1 && canonicals[0] === expectedUrl, `got ${JSON.stringify(canonicals)}`);
  check(`robots index,follow (${r.path})`, robots.length === 1 && robots[0] === "index,follow", `got ${JSON.stringify(robots)}`);

  // Title & description uniqueness across all indexed routes
  check(`unique title (${r.path})`, !seenTitles.has(r.title), `duplicate with ${seenTitles.get(r.title)}`);
  seenTitles.set(r.title, r.path);
  check(`unique description (${r.path})`, !seenDescs.has(r.description), `duplicate with ${seenDescs.get(r.description)}`);
  seenDescs.set(r.description, r.path);

  // Open Graph & Twitter tags
  const ogTitle = getAll(html, /<meta[^>]*property="og:title"[^>]*content="([^"]*)"/g);
  const ogDesc = getAll(html, /<meta[^>]*property="og:description"[^>]*content="([^"]*)"/g);
  const ogUrl = getAll(html, /<meta[^>]*property="og:url"[^>]*content="([^"]*)"/g);
  const ogType = getAll(html, /<meta[^>]*property="og:type"[^>]*content="([^"]*)"/g);
  const ogImg = getAll(html, /<meta[^>]*property="og:image"[^>]*content="([^"]*)"/g);
  const twImg = getAll(html, /<meta[^>]*name="twitter:image"[^>]*content="([^"]*)"/g);

  check(`og:title (${r.path})`, ogTitle.length === 1 && ogTitle[0] === r.title);
  check(`og:description (${r.path})`, ogDesc.length === 1 && ogDesc[0] === r.description);
  check(`og:url (${r.path})`, ogUrl.length === 1 && ogUrl[0] === expectedUrl);
  check(`og:type (${r.path})`, ogType.length === 1 && ogType[0] === (r.section === "resource" ? "article" : "website"));
  check(`og:image present & absolute (${r.path})`, ogImg.length === 1 && ogImg[0].startsWith(`${SITE}/`), `got ${JSON.stringify(ogImg)}`);
  check(`twitter:image present & absolute (${r.path})`, twImg.length === 1 && twImg[0].startsWith(`${SITE}/`));

  // Verify OG image asset actually exists on disk in dist/
  if (ogImg[0]?.startsWith(`${SITE}/`)) {
    const relImg = ogImg[0].slice(SITE.length + 1);
    check(`og:image file exists (${r.path})`, fs.existsSync(path.join(DIST, relImg)), `missing ${relImg}`);
  }

  // Verify all <img src="/assets/..."> in prerendered HTML exist on disk
  for (const src of getAll(html, /<img[^>]*src="(\/assets\/[^"]+)"/g)) {
    check(`asset exists (${r.path} -> ${src})`, fs.existsSync(path.join(DIST, src.replace(/^\/+/, ""))));
  }

  // Verify favicons present
  check(`favicon links present (${r.path})`, html.includes('href="/favicon.ico"') && html.includes('href="/apple-touch-icon.png"'));

  // Verify JSON-LD parses cleanly
  const ldScripts = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  check(`JSON-LD present (${r.path})`, ldScripts.length >= 2, `found ${ldScripts.length}`);
  for (const [, raw] of ldScripts) {
    let valid = false;
    try {
      JSON.parse(raw);
      valid = true;
    } catch {
      valid = false;
    }
    check(`JSON-LD valid JSON (${r.path})`, valid);
  }

  // Verify NO stale lovable.app references for C4 pages
  check(`no scanar.lovable.app (${r.path})`, !html.includes("scanar.lovable.app"));

  // Verify all internal <a href="/..."> links resolve and indexed pages don't point at legacy redirect URLs
  for (const href of getAll(html, /<a[^>]*href="(\/[^"#?]*)"/g)) {
    const clean = href.length > 1 ? href.replace(/\/+$/, "") : href;
    check(`valid internal link (${r.path} -> ${clean})`, validDestinations.has(clean));
    check(`canonical internal link, not legacy redirect (${r.path} -> ${clean})`, !legacySet.has(clean));
  }
}

// 5. Verify all 11 non-indexed public routes are prerendered with noindex,follow and full OG metadata
for (const p of PUBLIC_NOINDEX_PATHS) {
  const file = htmlPathFor(p);
  check(`noindex page exists: ${p}`, fs.existsSync(file));
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, "utf8");
  const robots = getAll(html, /<meta[^>]*name="robots"[^>]*content="([^"]*)"/g);
  const titles = getAll(html, /<title[^>]*>([^<]+)<\/title>/g);
  const descs = getAll(html, /<meta[^>]*name="description"[^>]*content="([^"]*)"/g);
  const ogImg = getAll(html, /<meta[^>]*property="og:image"[^>]*content="([^"]*)"/g);
  const text = rootBodyText(html);

  check(`noindex robots (${p})`, robots.length === 1 && robots[0].includes("noindex"), `got ${JSON.stringify(robots)}`);
  check(`noindex has title (${p})`, titles.length === 1 && titles[0].length > 5);
  check(`noindex has description (${p})`, descs.length === 1 && descs[0].length > 20);
  check(`noindex has og:image (${p})`, ogImg.length === 1 && ogImg[0].startsWith(`${SITE}/`));
  check(`noindex prerendered body (${p})`, text.length > 30);
  check(`noindex no scanar.lovable.app (${p})`, !html.includes("scanar.lovable.app"));
  if (ogImg[0]?.startsWith(`${SITE}/`)) {
    const relImg = ogImg[0].slice(SITE.length + 1);
    check(`noindex og:image exists (${p})`, fs.existsSync(path.join(DIST, relImg)), `missing ${relImg}`);
  }
}

// 6. Verify all 12 legacy redirects
for (const [from, to] of Object.entries(LEGACY_REDIRECTS)) {
  const file = htmlPathFor(from);
  check(`legacy redirect exists: ${from}`, fs.existsSync(file));
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, "utf8");
  const targetCanonical = `${SITE}${to === "/" ? "/" : to}`;
  check(`legacy redirect canonical (${from} -> ${to})`, html.includes(`rel="canonical" href="${targetCanonical}"`));
  check(`legacy redirect noindex (${from})`, html.includes('name="robots" content="noindex,follow"'));
  check(`legacy redirect meta refresh (${from} -> ${to})`, html.includes(`content="0; url=${to}"`));
  check(`legacy redirect favicon (${from})`, html.includes('href="/favicon.ico"'));
}

console.log(`\nSEO & prerender verification: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
