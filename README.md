# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/9ed464e6-fe7e-4968-bb95-902b4f49ede8

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/9ed464e6-fe7e-4968-bb95-902b4f49ede8) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/9ed464e6-fe7e-4968-bb95-902b4f49ede8) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)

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

### Rollout

1. Deploy the `send-outreach` and `auto-outreach` guards before migrating. Run the rollout between scheduled jobs so the old sender cannot pick up newly classified projects.
2. Apply the Drizzle journal through `0033_opportunity_review`. Deploy `contact-intel`, `ingest-opportunity`, `permit-sync`, `sam-sync`, `outreach-v3-rollout` and `daily-digest` with the updated shared modules. Publish the admin UI.
3. In a disposable migrated database, run `scripts/opportunity-review-tests.sql` as the migration owner. Its test transaction rolls back. Check the researcher workspace, then check that Ready to Send shows the same projects as Outreach. Do not run a live send as a test.
