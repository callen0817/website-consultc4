# Maximum Email Coverage + Sales-Driven Outreach V3

## Goal
Process every current Ready-to-Send opportunity through one free-only contact sweep, maximize legitimate business-email coverage, and offer stronger deterministic sales copy without changing approvals, statuses, sent messages, or the public website.

## 1. Expand the existing contact waterfall
- Keep opportunity approval and contactability separate; a missing contact never changes Ready to Send.
- Reuse C4 company/contact intelligence first, including aliases, confirmed domains, prior contacts, phones, forms, and duplicate-company results.
- Broaden acceptable contacts in this order:
  1. verified project-specific person;
  2. relevant business contact at a verified participating company;
  3. legitimate published general company mailbox;
  4. inferred business email only when person, employment, and domain are verified and the email independently validates as safe;
  5. unresolved, retained for future continuation.
- Exclude inappropriate mailboxes and all private/personal contact harvesting.
- Keep factual provenance for every company, domain, person, and email association.
- For participant-unknown and individual-only records, use only the already approved public/free mechanisms. Do not infer association from proximity or industry alone.

## 2. Make the backlog sweep durable and complete
- Add a one-time full-sweep mode that reconciles the entire Ready-to-Send population immediately.
- Process internal/cache-only classifications across all records without the normal small-pass restriction.
- Run external website/domain work in bounded resumable batches so timeouts do not lose progress.
- Define “sweep complete” precisely: report records that exhausted every currently available permitted stage separately from records still waiting for free credits or future continuation. Merely assigning an initial classification is not completion.
- Preserve the normal daily 10:00/10:20/10:40 UTC continuation schedule after the sweep.
- Read Hunter and ZeroBounce balances before use, enforce free-plan-only operation, stop each provider at zero, and continue all work not needing that provider.
- Never buy credits, incur overages, send email, modify approved copy, or change opportunity status.

## 3. Normalize contactability and reporting
- Map every Ready-to-Send record to a clear operational state: Contact Ready, Contact Review, Company Contact Only, Phone Only, Contact Form Only, Individual Only, No Participant, No Contact Found, or Waiting for Free Credits.
- Preserve the more detailed evidence class for direct-project, relevant-company-person, general-company, public, inferred-verified, and risky/catch-all emails.
- Count a legitimate general company mailbox at a verified participating company as successful email coverage, while labeling it separately from named-person email.
- Update the Contacts page to show the complete queue, provider balances, sweep progress, coverage totals, and duplicate-recipient/company warnings.
- Report totals requested by C4: people, companies, confirmed domains, unique/duplicate recipients, reusable company intelligence, email classes, phones/forms, provider calls and balances, records requiring no external lookup, and explicit zero counts for sends, status changes, approved-draft changes, AI use, and paid spend.

## 4. Add deterministic C4_OUTREACH_V3
- Build a zero-AI sales writer using the existing verified-fact classification and stable per-record variation.
- Use concise project signal → relevant service → business value → C4 credibility → direct next action structure.
- Keep claims factual: no invented deadlines, recipient responsibility, project need, clients, metrics, or superiority.
- Keep cold-email pricing amounts prohibited while allowing a call to discuss scope, schedule, deliverables, and pricing.
- Use neutral project/team language unless direct responsibility is verified; use organization-directed copy for general inboxes.
- Add tests for deterministic variation, 80–150-word target length, strong non-open-ended calls to action, safe recipient framing, and pricing/fabrication guards.

## 5. Preserve drafts and approvals
- Generate V3 independently of contact discovery as an optional version for every eligible unsent Ready-to-Send opportunity, including records without a contact yet; do not silently replace current approved V2 or manually edited copy.
- Add per-record Keep Current / Replace with V3 controls.
- Add a confirmed batch action for replacing eligible unsent, unlocked V2 drafts with V3.
- Preserve the exact prior draft in version history; never touch sent drafts, manually locked drafts without confirmation, contact approval, or opportunity status.
- Keep sending as a separate explicit action after contact approval; generating, replacing, or approving a contact never sends.

## 6. Verification and live operation
- Run deterministic writer/contact tests and confirm the preview builds cleanly.
- Browser-check the Contacts and Outreach flows on desktop and mobile without sending.
- Deploy the changed backend functions.
- Capture before counts for Ready to Send, statuses, approved drafts, and sent emails.
- Run the one-time full sweep to completion through resumable passes, then capture the requested final report and prove: emails sent = 0, statuses changed = 0, approved drafts changed = 0, paid spend = $0.
- The final report must state: total Ready to Send; sendable email found; contacts awaiting approval; general company mailboxes; named-person verified emails; inferred and independently verified emails; waiting only for free credits; genuinely exhausted with no email; email coverage percentage; V3 generated out of all eligible unsent opportunities; paid spend $0; AI use 0; migration/test sends 0; status changes 0; existing approved-draft changes 0.
- Publish only after the acceptance checks pass, then return the system to its normal daily schedule and freeze it again.

## Boundaries
- No public-site, pricing, SEO, acquisition-source, qualification, or project-scoring changes.
- No new paid provider, AI/LLM use, automatic sending, guessed unverified sendable addresses, deletion, or automatic rejection/archive.
- This is an operational extension of the existing Contact Intelligence and deterministic outreach system, not a new acquisition subsystem.

## Technical notes
- Extend the existing `contact-intel` queue and durable `contact_queue` checkpoint rather than creating a parallel CRM.
- Use existing company/contact cache tables and append-only outreach draft history.
- Add schema only if required for normalized contactability/evidence labels or sweep audit fields; every new public table receives explicit grants and staff-only row security.
- Keep `send-outreach` server guards authoritative: Ready to Send, approved contact, valid email, unsent, non-demo, non-priced copy, explicit invocation.
