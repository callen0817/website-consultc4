# Architecture rules

- Admin navigation uses one shared section/tab registry while existing child URLs stay valid; legacy source pages redirect to Opportunities category filters, and recovery filters use real event-linked compound evidence rather than inventing recovery opportunities.

- Contact research runs through one durable free-only queue with a database lease (`contact-intel` queue/sweep modes, cron 10:00/10:20/10:40 UTC, state in `contact_queue`) — internal classification may cover the full backlog immediately, external work stays bounded, and neither path sends nor changes statuses.
- C4_OUTREACH_V3 uses plain, recognizable service terms in the first two sentences and is generated as a versioned optional draft for every eligible unsent Ready-to-Send opportunity — prior versions remain in history and approved copy changes only after explicit staff replacement.
- Auto outreach runs via `auto-outreach` (cron weekdays 14:00 UTC): writes missing V3 drafts, auto-attaches best researched email, sends ≤25/day through `send-outreach` guards — staff approval and a reviewed contact are required; daily cap protects domain reputation.

- Consolidated or renamed public services retain legacy URL redirects while the SEO registry lists only their canonical service — existing links keep working without duplicate service listings.
- Render the external product partnership through one shared public section on Home and Resources — keeps partner wording, logo and destination consistent without changing C4 service workflows.

- Outsourced contact researchers use the `researcher` role and only reach Approved and Ready-to-Send projects through security-definer `researcher_*` functions at /research — they hold no staff/admin role, so every other table stays locked by existing RLS.
- Sent outreach becomes a lead via a database trigger on `opportunities.outreach_sent_at`, and unanswered outbound leads move to No response after 14 days via `expire_stale_leads` — every send path converts consistently without client code.
