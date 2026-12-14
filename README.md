# C4 Consulting

The production branch is `main`. Cloudflare builds with `bun run build` and publishes the site and API together with `npx --yes wrangler deploy --config wrangler.jsonc`. The build creates Worker handlers in `worker/generated` from the sources in `supabase/functions`. Do not edit generated handlers. Requests to `/functions/v1/` stay on the site. The browser uses the dedicated C4 Supabase project for Auth and row-level-secured data. Only the public project URL and publishable key belong in the browser.

## Configuration

- Put `SUPABASE_SERVICE_ROLE_KEY` and a consultc4.com sending-only `RESEND_API_KEY` in encrypted production Worker secrets. Use a separate sending-only key for Supabase Auth SMTP. Require confirmed emails. Set the site URL to https://consultc4.com and allow https://consultc4.com/admin for sign-in.
- Enable the Gmail API in the C4 Google Workspace project. Configure an internal Google Auth Platform audience and a Web application OAuth client with the exact redirect URI `https://consultc4.com/api/gmail/callback`. Store `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the production Worker. Reconnect Gmail after rotating the client secret. Only the read-only Gmail scope is requested. Outgoing messages use Resend.
- Use `OPPORTUNITY_INGEST_TOKEN` for external imports, with the same value in the importer. Internal jobs can run without it. Optional source and enrichment secrets are `SAM_GOV_API_KEY`, `SOCRATA_APP_TOKEN`, `HUNTER_API_KEY` and `ZEROBOUNCE_API_KEY`.
- For local development use an isolated Supabase project with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Use `bun run build` followed by Wrangler for the complete site and Worker. Production builds pin the C4 project. Never test live delivery during migration.

## Standalone database

On a **new, empty** project only, run `python3 scripts/prepare-database.py` and apply the generated SQL in order. This replays historical migrations without their old scheduler endpoints, jobs or first-signup role grant. Apply `supabase/standalone/restore-events.sql`, restore verified business data if applicable, then apply migration 0035 and `supabase/standalone/owner.sql`. Commit 0036 separately before applying 0037 and 0038. Do not import historical access tokens, passwords or grants. The verified C4 owner registers once on the admin login page. Check the new project before pausing previous schedules. Apply `supabase/standalone/schedule.sql` only when the new API is deployed and the old scheduler is inactive. Keep only one scheduler active during rollback.

## C4 opportunity review

The opportunity list starts on All opportunities. A dash means the project has no decision. Use Project filters for source category, project type, market and service.

| Review view | Stored status | Next step |
| --- | --- | --- |
| Unreviewed | `NOT_RESEARCHED` | Review ambiguous scope or wait for new evidence |
| Approved | `APPROVED` | Find a business email in the research queue |
| Ready to Send | `READY_TO_SEND` | Check the recipient and draft in Outreach |
| Not approved | `NOT_INTERESTED` | Leave out of research and outreach |

Migration 0033 applies `c4_scan_decision` to undecided projects. Review history records automatic and manual decisions. Existing approvals and rejections keep their decisions. The migration reconciles readiness by email and preserves active outreach. A staff override wins over a repeat import.

The restricted researcher workspace includes both approved states, with missing emails first. Phone numbers and contact forms alone leave projects in Approved. Saving or removing an email updates readiness in the same transaction. The free research queue and the scheduled catch-up use `attach_opportunity_contact` to associate matching candidates without replacing an existing recipient.

Readiness indicates a usable email format. The sending service also checks contact approval, message content, previous recipients and other restrictions. Staff can confirm an existing address by saving it on the detail page. A staff project approval authorizes scheduled delivery. Automatic selection leaves `outreach_approved_at` empty, so a staff member must allow scheduled outreach or explicitly send the message. No project review or contact save calls the email provider.

### Outreach responses

Open **Outreach → Responses** to review emails already sent. Project qualification stays separate. A recipient's decline applies to that conversation. An explicit unsubscribe blocks the address across projects, including manual sends through C4. Use **Record response** for replies received by phone or outside the matched thread.

- Sent records enter follow-up after 14 days without a recorded reply. The portal does not send reminders or expire outbound leads as lost. Advanced or manually closed leads keep their status.
- An administrator connects **chris@consultc4.com** directly with Google at [Responses](https://consultc4.com/admin/responses). Use **Check inbox** and check the last successful sync. A disconnected or incorrect mailbox leaves decisions unchanged.
- `sync-outreach-replies` checks up to 240 conversations every 15 minutes, prioritizing unchecked and oldest records. First checks go back to the original send date. The worker matches the original recipient, time and normalized subject or previously matched Gmail thread. Changed senders and unrelated subjects need manual review in Gmail. The sync includes Spam, excludes Trash both in search and on message labels, and skips automatic replies and sent mail. The initial Spam check goes back to the original send. A match in Spam is held by message ID for staff review even if later moved. Review the sender and content in Gmail under **Responses → Possible replies in Spam**. Dismiss to leave the lead unchanged or explicitly record the result. No Spam message body is stored.
- A local text classifier and explicit intent rules process only new reply content. The database stores decisions, timestamps, message keys and thread IDs. The portal links to the thread in Gmail. Use **Needs review** for ambiguous replies. Staff decisions take precedence, except for explicit opt-outs. No reply triggers outbound mail.
- Apply the journal through 0035 before deploying the updated sender and inbox worker. Run `scripts/outreach-responses-tests.sql` only against a disposable migrated database. Run `bun scripts/outreach-replies-tests.ts` for offline classification and matching tests.

## Account and project access

Share `https://consultc4.com/admin/login?register=1` with each team member. Personal and work email addresses are supported. Supabase email confirmation must stay enabled. The verified owner receives a link after verification and must sign in to choose a role or deny the request under **Users**. Registration, confirmation and opening the link grant no access to business records. The one-time owner bootstrap remains restricted to the verified owner address. Sign in again or refresh the waiting screen after approval.

- **Researcher** opens `/research` for approved project contacts. A contact save never sends outreach directly.
- **Scan technician** and **BIM consultant** open `/assignments` for their own current tasks and can update progress and notes. An admin opens **Active**, selects a won or active lead, then uses **Project team** to add instructions and an optional due date. Reassignment requires removing the prior assignment. Closing the project or removing a role ends access. Assignment history stays with the lead.
- **Admin** manages business records, assignments and outreach. Only the owner manages portal roles. Assign just one role per user. Notify the person separately once approved.

The scheduled access notice job checks for pending requests once a minute and only calls the Worker when needed. Verified requests are sent to chris@consultc4.com via Resend with a per-request idempotency key. Pending requests stay visible under **Users** during retries. Check this list for any failed notifications. The approval action runs in the portal and requires the verified owner session.

For existing deployments run 0036 in its own transaction, then 0037 and 0038. After deploying the Worker, apply only the `c4-access-notices` schedule line from `supabase/standalone/schedule.sql`. Exercise `scripts/team-tests.sql` in a disposable database only and run `node scripts/access-tests.mjs`, `node scripts/worker-tests.mjs` and `node scripts/inbox-tests.mjs` with test fixtures.
