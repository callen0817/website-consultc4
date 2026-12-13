export const ADMIN_SECTIONS = [
  { label: "Overview", to: "/admin", tabs: [] },
  { label: "Opportunities", to: "/admin/opportunities", tabs: [
    { label: "All opportunities", to: "/admin/opportunities" },
    { label: "Queue", to: "/admin/queue" },
    { label: "Compound", to: "/admin/compound" },
    { label: "Entities", to: "/admin/entities" },
  ] },
  { label: "Projects", to: "/admin/projects", tabs: [
    { label: "Leads", to: "/admin/projects", aliases: ["/admin/leads"] },
    { label: "Quotes", to: "/admin/quotes" },
    { label: "Active", to: "/admin/active" },
  ] },
  { label: "Outreach", to: "/admin/outreach", tabs: [
    { label: "Emails", to: "/admin/outreach" },
    { label: "Responses", to: "/admin/responses" },
    { label: "Contacts", to: "/admin/contacts" },
    { label: "Daily runs", to: "/admin/sources" },
    { label: "Performance", to: "/admin/performance" },
    { label: "Issues", to: "/admin/issues" },
    { label: "Territories", to: "/admin/territories" },
  ] },
  { label: "Templates", to: "/admin/templates", tabs: [
    { label: "Proposal", to: "/admin/templates", aliases: ["/admin/proposal"] },
    { label: "Invoice", to: "/admin/invoice" },
  ] },
  { label: "SEO", to: "/admin/seo", tabs: [] },
  { label: "Users", to: "/admin/users", tabs: [] },
];

export const matchesAdminPath = (pathname: string, to: string) =>
  pathname === to || (to !== "/admin" && pathname.startsWith(`${to}/`));

export const getAdminSection = (pathname: string) => ADMIN_SECTIONS.find((section) =>
  matchesAdminPath(pathname, section.to) || section.tabs.some((tab) =>
    matchesAdminPath(pathname, tab.to) || ("aliases" in tab && tab.aliases?.some((alias) => matchesAdminPath(pathname, alias))),
  ),
);
