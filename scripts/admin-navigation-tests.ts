import { getAdminSection } from "../src/config/adminNavigation";

const cases = [
  ["/admin/responses", "Outreach"],
  ["/admin/projects", "Projects"], ["/admin/leads/example", "Projects"],
  ["/admin/quotes", "Projects"], ["/admin/active", "Projects"],
  ["/admin/templates", "Templates"], ["/admin/proposal", "Templates"], ["/admin/invoice", "Templates"],
  ["/admin/outreach", "Outreach"], ["/admin/contacts", "Outreach"], ["/admin/sources", "Outreach"],
  ["/admin/performance", "Outreach"], ["/admin/issues", "Outreach"], ["/admin/territories", "Outreach"],
  ["/admin/opportunities/example", "Opportunities"], ["/admin/queue", "Opportunities"],
  ["/admin/compound", "Opportunities"], ["/admin/entities/event/example", "Opportunities"],
];
for (const [path, expected] of cases) {
  const actual = getAdminSection(path)?.label;
  if (actual !== expected) throw new Error(`${path}: expected ${expected}, got ${actual}`);
}
console.log(`${cases.length} admin section rules passed`);
