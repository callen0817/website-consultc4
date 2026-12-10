import SiteLayout from "@/components/SiteLayout";
import { SITE } from "@/seo/content";
import { JsonLd, breadcrumb } from "@/seo/Seo";

const crumbs = [{ name: "Home", path: "/" }, { name: "Privacy Policy", path: "/privacy" }];

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-12 border-t border-border pt-8">
    <h2 className="font-display text-2xl">{title}</h2>
    <div className="mt-4 space-y-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
  </section>
);

const Privacy = () => (
  <SiteLayout>
    <JsonLd
      data={[
        {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Privacy Policy | C4 Consulting",
          url: `${SITE}/privacy`,
          description: "How C4 Consulting collects and uses information submitted through consultc4.com.",
        },
        breadcrumb(crumbs),
      ]}
    />

    <div className="container mx-auto max-w-3xl px-6 py-20">
      <p className="mono text-[11px] uppercase tracking-[0.16em] text-accent">Legal</p>
      <h1 className="mt-3 font-display text-5xl tracking-tight">Privacy Policy</h1>
      <p className="mt-4 text-sm text-muted-foreground">
        This policy explains what information this website collects and how it is used. It describes our
        current practices and is separate from any project contract terms.
      </p>

      <Section title="Who we are">
        <p>
          This website is operated by Creative Coordinated Construction Consulting LLC, doing business as
          C4 Consulting. You can reach us at{" "}
          <a className="underline" href="mailto:chris@consultc4.com">chris@consultc4.com</a>.
        </p>
      </Section>

      <Section title="Information we collect">
        <ul className="list-disc space-y-2 pl-5">
          <li>Contact details you give us: name, email address, phone number and company name.</li>
          <li>
            Project information you enter: project type, deliverables requested, approximate size, timeline,
            existing data you already hold, and any notes you choose to add.
          </li>
          <li>Property or project location, such as address, city, state or country.</li>
          <li>
            How you reached us: referring website, campaign and link parameters (for example source, medium,
            campaign and content tags), and which landing page you arrived on.
          </li>
          <li>
            Basic website interaction data tied to an anonymous session identifier, such as which steps of the
            project configurator you completed and which buttons you used.
          </li>
          <li>Anything else you voluntarily submit by email or through a form.</li>
        </ul>
        <p>
          We do not ask for payment card details, government identifiers or other sensitive personal
          information through this website.
        </p>
      </Section>

      <Section title="How we use it">
        <ul className="list-disc space-y-2 pl-5">
          <li>To respond to your inquiry and answer questions.</li>
          <li>To prepare capture recommendations and preliminary project estimates.</li>
          <li>To communicate with you about the services you asked about.</li>
          <li>To operate, maintain and improve this website and our services.</li>
          <li>To understand which campaigns and referral sources bring in project inquiries.</li>
          <li>To detect and prevent spam, abuse and fraudulent submissions.</li>
        </ul>
        <p>
          Every estimate shown on this website is preliminary and is reviewed by a person at C4 before any
          work or pricing is confirmed.
        </p>
      </Section>

      <Section title="Sharing">
        <p>
          We do not sell your personal information. We do not share it with advertisers. Information you submit
          is available to C4 personnel who need it in order to respond to your request, and to the hosting and
          database services we use to run this website and store submissions on our behalf.
        </p>
        <p>
          We may disclose information if required by law, or where necessary to protect our rights or prevent
          abuse.
        </p>
      </Section>

      <Section title="Retention">
        <p>
          We keep project inquiries and related correspondence for as long as needed to respond to you, carry
          out any resulting work, and maintain ordinary business records. You may ask us to delete your
          inquiry at any time.
        </p>
      </Section>

      <Section title="Your choices">
        <p>
          You can ask us what information we hold about you, ask for corrections, or ask us to delete it by
          emailing <a className="underline" href="mailto:chris@consultc4.com">chris@consultc4.com</a>. You can
          stop providing information at any time by not submitting a form; you can ask us to stop contacting
          you by replying to any message.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Submissions are transmitted over an encrypted connection and stored in access-controlled systems.
          No method of transmission or storage is perfectly secure, so we cannot guarantee absolute security.
        </p>
      </Section>

      <Section title="Children">
        <p>This website is intended for business use and is not directed to children under 13.</p>
      </Section>

      <Section title="Changes">
        <p>
          If we change this policy we will update this page and the date below. Continued use of the website
          after an update means you accept the revised policy.
        </p>
        <p className="mono text-[11px] uppercase tracking-[0.14em]">Last updated: September 2026</p>
      </Section>
    </div>
  </SiteLayout>
);

export default Privacy;
