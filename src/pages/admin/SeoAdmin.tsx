import AdminShell from "./AdminShell";
import { SEO_ROUTES, SITE } from "@/seo/content";

/** Staff-only read of the SEO registry. Search Console remains the authority for real indexing data. */
const SeoAdmin = () => (
  <AdminShell>
    <h1 className="font-display text-4xl">SEO</h1>
    <p className="mt-2 text-sm text-muted-foreground">
      {SEO_ROUTES.length} indexable public URLs, all in <a className="underline" href={`${SITE}/sitemap.xml`} target="_blank" rel="noreferrer">sitemap.xml</a>. Impressions, clicks and index status live in Google Search Console.
    </p>
    <div className="mt-8 overflow-x-auto border-t border-border">
      <table className="w-full min-w-[900px] text-left text-xs">
        <thead className="mono uppercase tracking-[0.1em] text-muted-foreground">
          <tr><th className="py-3 pr-4">URL</th><th className="pr-4">Title</th><th className="pr-4">Meta description</th><th className="pr-4">Canonical</th><th className="pr-4">Sitemap</th><th>Updated</th></tr>
        </thead>
        <tbody>
          {SEO_ROUTES.map((r) => (
            <tr key={r.path} className="border-t border-border align-top">
              <td className="py-3 pr-4"><a className="underline" href={r.path} target="_blank" rel="noreferrer">{r.path}</a></td>
              <td className="pr-4">{r.title} <span className="text-muted-foreground">({r.title.length})</span></td>
              <td className="pr-4 text-muted-foreground">{r.description} ({r.description.length})</td>
              <td className="pr-4 break-all">{SITE}{r.path === "/" ? "/" : r.path}</td>
              <td className="pr-4">Yes</td>
              <td>{r.lastmod}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </AdminShell>
);

export default SeoAdmin;
