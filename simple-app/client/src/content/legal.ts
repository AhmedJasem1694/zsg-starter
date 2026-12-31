import { BRAND, SUPPORT_EMAIL } from "@/lib/brandCopy";
/**
 * Legal page copy: privacy notice and website terms.
 *
 * DRAFTS. Both carry a banner saying so, and neither is in force until someone
 * removes it deliberately. Every fact that only the business can supply is
 * marked [TODO] rather than guessed: there is no company number, registered
 * address, trading name or supervisory-authority registration in this
 * repository, and inventing any of them would put a false statement on a
 * public legal page.
 *
 * Where this describes the product it is grounded in the code, not aspiration.
 * The processing described matches ALLOWED_CLAIMS and the limits recorded in
 * NOT_YET_CLAIMS: contract text goes to a model routing service, personal data
 * is removed before it does and restored after, no retention or training
 * instruction is sent to the provider, and the database and uploaded files are
 * both backed up daily to object storage in Amsterdam. A privacy notice that
 * contradicted any of that would be the most expensive kind of wrong.
 *
 * Two facts established on 30 October 2026 by inspecting the deployment
 * rather than the code, because neither is recorded anywhere in this
 * repository:
 *
 *   Data is stored in the NETHERLANDS, moved from us-west2 on 7 November 2026
 *   and verified against the Railway API rather than config: both volumes
 *   report europe-west4. Storage therefore rests on UK adequacy. The review
 *   path still leaves the EEA, because OpenRouter and Anthropic are US
 *   companies, and that transfer is the one a solicitor still needs to
 *   resolve.
 *
 *   Uploaded files ARE now retained, on their own volume since 31 October
 *   2026 and copied to object storage daily since 7 November. Files uploaded
 *   before 31 October were destroyed by redeploys and are gone; the retention
 *   section says so rather than implying they were always kept.
 *
 * Reviewer: anything in square brackets needs a decision. Everything else is a
 * statement about the product that can be checked against the codebase.
 */

export interface LegalBlock {
  heading: string;
  /** Prose paragraphs in reading order. */
  paragraphs?: string[];
  /** Flat list. Used where enumeration is clearer than prose. */
  bullets?: string[];
  /** Label and value pairs, for things like lawful bases per purpose. */
  rows?: Array<{ label: string; value: string }>;
}

/**
 * Two kinds of unfinished, and they must not render the same way.
 *
 * [TODO: ...] is a BLANK: a fact missing from the final text, like the
 * registered company number. It renders, marked, because a draft that hides
 * its blanks looks finished when it is not.
 *
 * [REVIEWER: ...] is an INSTRUCTION to whoever is reviewing the draft, like
 * "confirm with the solicitor whether EU GDPR also applies". It is stripped
 * before rendering. A visitor reading a privacy notice should not be shown
 * the internal workflow behind it: the page is a draft, not a worklist, and
 * publishing the worklist is not the same kind of honesty.
 */
export const LEGAL_GAP_PATTERN = /\[TODO:\s*([^\]]+)\]/g;
export const LEGAL_REVIEWER_PATTERN = /\s*\[REVIEWER:\s*([^\]]+)\]/g;

/**
 * Every unresolved gap still rendered on a page, in reading order.
 *
 * Used by the layout to say how many remain, so a draft cannot quietly look
 * finished, and by the close-out report so nothing stays silent in the code.
 */
export function outstandingGaps(page: LegalPage): string[] {
  const found: string[] = [];
  const scan = (s: string) => {
    // split() on a pattern with one capture group alternates text, capture,
    // text, ... so the odd indices are the gaps. The same mechanism the
    // renderer uses, deliberately: one definition of what counts as a gap.
    // Avoids matchAll, which this tsconfig's target cannot iterate.
    //
    // Reviewer notes are stripped first, exactly as the renderer strips them,
    // or the banner would count instructions nobody can see as outstanding
    // blanks and the number would mean nothing.
    const parts = s.replace(LEGAL_REVIEWER_PATTERN, "").split(LEGAL_GAP_PATTERN);
    for (let i = 1; i < parts.length; i += 2) found.push(parts[i].trim());
  };
  scan(page.updatedLabel);
  page.intro.forEach(scan);
  for (const b of page.blocks) {
    b.paragraphs?.forEach(scan);
    b.bullets?.forEach(scan);
    b.rows?.forEach((r) => { scan(r.label); scan(r.value); });
  }
  return found;
}


/** Every instruction still awaiting the reviewing solicitor. Not rendered. */
export function reviewerChecklist(page: LegalPage): string[] {
  const found: string[] = [];
  const scan = (str: string) => {
    const parts = str.split(LEGAL_REVIEWER_PATTERN);
    for (let i = 1; i < parts.length; i += 2) found.push(parts[i].trim());
  };
  scan(page.updatedLabel);
  page.intro.forEach(scan);
  for (const b of page.blocks) {
    b.paragraphs?.forEach(scan);
    b.bullets?.forEach(scan);
    b.rows?.forEach((r) => { scan(r.label); scan(r.value); });
  }
  return found;
}

export interface LegalPage {
  title: string;
  /** Shown under the title. Not a commitment to a review cadence. */
  updatedLabel: string;
  intro: string[];
  blocks: LegalBlock[];
}

/** Removing this line is the act of putting the page into force. Do it deliberately. */
export const LEGAL_BANNER = "Draft for review. Not yet in force.";

export const LEGAL_NAV = {
  links: [
    { to: "/", label: "Home" },
    { to: "/security", label: "Security" },
    { to: "/privacy", label: "Privacy" },
    { to: "/terms", label: "Terms" },
  ],
};

export const CONTACT_EMAIL = `${SUPPORT_EMAIL}`;

// ── Privacy notice ────────────────────────────────────────────────────────────

export const PRIVACY: LegalPage = {
  title: "Privacy notice",
  updatedLabel: "Last updated: [TODO: date this notice is approved]",
  intro: [
    `This notice explains what personal data ${BRAND} collects, why, and what rights you have over it. It covers both this website and the ${BRAND} product.`,
    "It is written for UK GDPR and the Data Protection Act 2018. [REVIEWER: confirm with the reviewing solicitor whether EU GDPR also applies, which depends on whether customers or their counterparties are established in the EU.]",
  ],
  blocks: [
    {
      heading: "Who is responsible for your data",
      paragraphs: [
        "[TODO: registered company name] is the controller for personal data collected through this website, and for the personal data of the people who use the product.",
        "[TODO: registered company number]. [TODO: registered office address]. Neither is recorded anywhere in this product, so both must be supplied rather than assumed.",
        `For personal data contained inside contracts that a customer uploads, the customer is the controller and ${BRAND} is a processor acting on their instructions. [REVIEWER: confirm this split with the reviewing solicitor, and confirm whether a separate data processing agreement is needed before the first paying customer.]`,
      ],
    },
    {
      heading: "What we collect through this website",
      bullets: [
        "The contact form: your name, work email address, company name, role, and anything you choose to write in the optional free-text field.",
        "The technical information any web server receives with a request, including your IP address. The contact form records the IP address of a submission to limit abuse of the form.",
        "[REVIEWER: confirm whether any analytics or cookie-based measurement will be added. There is none in the product today, and none is described here because none exists. If any is added, this section and a cookie notice must be written before it ships.]",
      ],
    },
    {
      heading: "What we collect through the product",
      bullets: [
        "Account data: name, email address, and the role recorded against your account.",
        "The contracts you upload, and anything inside them. Commercial contracts routinely contain personal data such as signatory names, job titles, contact details and addresses. We do not control what a counterparty puts in a document.",
        "A record of actions taken in the product: uploads, reviews, decisions, escalations and approvals, together with the reason given for an approval decision and the identity of the person who recorded it.",
        "Files you add alongside a contract, including any supporting documents or recordings.",
      ],
    },
    {
      heading: "Why we use it, and on what lawful basis",
      rows: [
        {
          label: "Responding to a contact form submission",
          value: "Legitimate interests: replying to someone who has asked us to get in touch. You can ask us to delete the enquiry at any time.",
        },
        {
          label: "Providing the product to a customer",
          value: "Performance of a contract with the customer organisation. For individual users within that organisation, legitimate interests in operating the service they have been given access to.",
        },
        {
          label: "Reviewing contracts, including any personal data they contain",
          value: "Performance of a contract with the customer, who instructs the processing. [REVIEWER: the reviewing solicitor should confirm whether any special category data is foreseeable in the contract types in scope, and if so what additional condition applies.]",
        },
        {
          label: "Keeping a record of decisions and approvals",
          value: "Legitimate interests in maintaining an auditable record, which is the purpose of the product, and the customer's own legal and governance obligations.",
        },
        {
          label: "Securing the service and preventing abuse",
          value: "Legitimate interests in keeping the service available and not being used to send unsolicited mail.",
        },
      ],
    },
    {
      heading: "Who else processes it",
      paragraphs: [
        "We use third parties to run the service. They act on our instructions and are named here by category, because the specific suppliers may change.",
      ],
      bullets: [
        "Hosting and database: Railway, which runs the application and stores its database. The storage volumes holding the database and your uploaded files are both in Railway's europe-west4 region, in the Netherlands, and the application that processes your contracts runs in Railway's EU West region. This moved from the United States on 7 November 2026.",
        "Backup storage: Railway object storage, in its Amsterdam region in the Netherlands. A copy of the database, which includes contract metadata, the clause text extracted from your documents and the record of actions and decisions, is written there daily and the last seven are kept. Original uploaded files are not included in it.",
        "Email delivery: Resend, which sends approval requests, review notifications and replies to contact form submissions.",
        "AI model providers, reached through a model routing service: contract text is sent to OpenRouter, which forwards it to the configured model provider. The model in use is Anthropic's Claude. Our position on inputs: before any text is sent, party names and personal identifiers such as email addresses, telephone numbers, postcodes and bank details are replaced with placeholders, and restored only after the response comes back. That is a control we implement. The contract language itself still reaches the provider. Our position on outputs: the clause text we keep is taken from your document rather than from the model's reply, so a model's wording does not become your contract's wording in our records. [REVIEWER: obtain the data processing terms for OpenRouter and Anthropic, and confirm whether a processor agreement is needed with each.]",
        "No document storage integration is in use. Google Drive and SharePoint are supported by the product but are not connected on this deployment, so no data reaches either.",
      ],
    },
    {
      heading: "Our position on training, and what we do not yet control",
      paragraphs: [
        // The first sentence used to read "we do not train on your documents",
        // which mapped to nothing in the register and so was an absolute on a
        // legal page. It is now ALLOWED_CLAIMS.no-model-training, written
        // against the code: two outbound calls exist in the whole product and
        // neither trains anything. Stated as what the product contains, which
        // is the form that can be checked.
        "Our position on training: no part of this product trains a model on your contracts. There is no training or fine-tuning step in it, and the only thing sent to a provider is the text of a single request. Anonymisation before that request is ours too, and it is real.",
        "What we do not control: what a model provider does with the text it receives is governed by that provider's own terms. The product sends no instruction to a provider asking it to withhold data from training or to delete it after the request, and the routing service forwards requests to more than one upstream provider. We state this as our position rather than as a promise because a promise here would be one we have no agreement to keep, and it would be wrong to tell you otherwise.",
        "[REVIEWER: once provider terms are obtained, replace the second paragraph with what those terms actually commit the providers to. The first paragraph is about this product and does not depend on them.]",
      ],
    },
    {
      heading: "Sending data outside the UK",
      paragraphs: [
        "Your data is stored in the Netherlands, which is in the European Economic Area. The United Kingdom has determined that the EEA offers an adequate level of protection, so storing it there rests on adequacy rather than on contractual safeguards. This is a change: until 7 November 2026 the data was in the United States.",
        "Contract text is additionally sent to OpenRouter and on to Anthropic when a review runs, with personal identifiers replaced beforehand as described above. Both are United States companies.",
        "The daily backup copies, of both the database and your uploaded files, are held in Amsterdam, also in the European Economic Area.",
        "So storing your contracts does not take them outside the area the United Kingdom treats as adequate. Reviewing one does: the text goes to the United States for the time it takes a model to read it, which is a transfer needing its own basis. [REVIEWER: state the transfer mechanism relied on for OpenRouter and for Anthropic, being the UK Addendum to the EU Standard Contractual Clauses, the UK Extension to the EU-US Data Privacy Framework where the recipient is certified under it, or another lawful basis. Do not write that a mechanism is in place until one has been entered into, and record where each signed instrument is held. Railway no longer needs one: hosting and backups are both in the EEA since 7 November 2026.]",
      ],
    },
    {
      heading: "How long we keep it",
      bullets: [
        "Contact form submissions: kept for [TODO: retention period for enquiries]. [REVIEWER: decide this. 24 months from last contact is a common choice for business enquiries and is easy to defend; anything open-ended is not.]",
        "Account data: for as long as the account exists, and then [TODO: period account data is kept after closure]. [REVIEWER: decide this. It should be short and should start at account closure, not at last login.]",
        "The review results drawn from your contracts, including the clause text extracted from them: for as long as the customer's account exists. These are in the database and persist.",
        "The original uploaded file: kept for as long as the customer's account exists, on storage that persists. This became true on 31 October 2026, when a storage volume was attached for uploads. Before that date files were written to the application server's own disk, which had none, and were destroyed each time the application was redeployed. Files uploaded before 31 October 2026 are therefore gone. The review results drawn from them are in the database and were not affected.",
        "The record of actions and decisions: retained for the life of the account, because deleting it would defeat the purpose of keeping it. [REVIEWER: decide whether a maximum period applies. Governance records are often kept six years to match the limitation period for contract claims, which would be a defensible answer here.]",
        "Deleting a whole account and everything attached to it is currently a manual request handled by a person rather than an automated process, and is completed within [TODO: deletion turnaround]. [REVIEWER: decide this, and pick something a person can actually meet. UK GDPR allows a month for an erasure request; promising less and missing it is worse than promising a month.]",
      ],
    },
    {
      heading: "Your rights",
      paragraphs: [
        "Under UK GDPR you have the right to ask for a copy of your personal data, to have inaccurate data corrected, to have data erased in some circumstances, to restrict or object to processing, and to receive certain data in a portable form. Where we rely on legitimate interests, you can object and we will stop unless we have compelling grounds to continue.",
        "If the personal data is inside a contract uploaded by a customer, that customer is the controller and we will refer your request to them.",
        "To exercise any of these rights, contact us using the details below. You also have the right to complain to the Information Commissioner's Office, the UK supervisory authority, at ico.org.uk.",
        "Our registration with the Information Commissioner's Office is [TODO: ICO registration number]. [REVIEWER: confirm the company is required to register and has paid the data protection fee. Most organisations processing personal data electronically are required to, and the number only exists once that is done. If registration turns out not to be required, delete this sentence rather than leaving a blank in it.]",
      ],
    },
    {
      heading: "Security",
      paragraphs: [
        "What the product does and does not do to protect data is described in detail on the security page, including the things it does not yet do. Please read it before relying on this service for sensitive material.",
        "[REVIEWER: once the measures described there change, revisit this notice and the security page together so they cannot drift apart.]",
      ],
    },
    {
      heading: "Changes to this notice",
      paragraphs: [
        "If this notice changes materially we will update the date at the top and, where the change affects customers, tell them directly.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [
        `Questions about this notice or about your data can be sent to ${CONTACT_EMAIL}.`,
        "[REVIEWER: confirm whether a Data Protection Officer is required. For an organisation of this size and activity it is unlikely to be mandatory, but the decision should be recorded.]",
      ],
    },
  ],
};

// ── Website terms of use ──────────────────────────────────────────────────────

export const TERMS: LegalPage = {
  title: "Terms of use",
  updatedLabel: "Last updated: [TODO: date these terms are approved]",
  intro: [
    `These terms govern your use of this website. They do not govern use of the ${BRAND} product itself, which is provided under a separate agreement with the customer organisation.`,
    `These terms cover this website only. The terms on which the ${BRAND} product itself is supplied are a separate agreement, and nothing here replaces or summarises them. [REVIEWER: those subscription terms have not been drafted. They are needed before the first paying customer.]`,
  ],
  blocks: [
    {
      heading: "Who we are",
      paragraphs: [
        "This website is operated by [TODO: registered company name], [TODO: registered company number], whose registered office is at [TODO: registered office address].",
      ],
    },
    {
      heading: "Using this site",
      paragraphs: [
        "You may read this site and use the contact form to get in touch. Please do not use the site in a way that breaks any law, interferes with the site or anyone else's use of it, or attempts to gain access to any part of it you have not been given access to.",
        "We may change or withdraw any part of this site at any time. The site is provided as it is, and we do not promise it will always be available or free of errors.",
      ],
    },
    {
      heading: "Information on this site",
      paragraphs: [
        `The content of this site is for general information about the product. It is not legal advice and must not be relied on as legal advice. ${BRAND} is a tool used by legal and finance teams; it does not replace a qualified adviser, and no part of this site creates a solicitor and client relationship.`,
        "We try to keep what we publish about the product accurate and current. If you find something on this site that is wrong, please tell us using the contact details below.",
      ],
    },
    {
      heading: "The contact form",
      paragraphs: [
        "When you submit the contact form, we use the details you give us to reply. How we handle that data is set out in the privacy notice.",
        "Please do not send confidential or privileged material through the contact form or by email before an agreement is in place.",
      ],
    },
    {
      heading: "Intellectual property",
      paragraphs: [
        "The content, design, wordmark and software behind this site belong to [TODO: registered company name] or are used with permission. You may not copy or reuse them except as the law allows or as we have agreed in writing.",
      ],
    },
    {
      heading: "Links to other sites",
      paragraphs: [
        "Where this site links elsewhere, those sites are not under our control and we are not responsible for their content.",
      ],
    },
    {
      heading: "Our responsibility to you",
      paragraphs: [
        "Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or for anything else that cannot lawfully be limited.",
        "Subject to that, we are not responsible for any loss arising from use of this site, in particular any business loss such as lost profit, lost revenue, lost data or lost opportunity.",
        "[REVIEWER: the reviewing solicitor should set the liability position for the website, and confirm it is consistent with the product subscription terms once those exist.]",
      ],
    },
    {
      heading: "Changes to these terms",
      paragraphs: [
        "We may change these terms. The version on this page is the one that applies, and the date at the top shows when it last changed.",
      ],
    },
    {
      heading: "Governing law",
      paragraphs: [
        "These terms are governed by the law of England and Wales, and the courts of England and Wales have exclusive jurisdiction. [REVIEWER: confirm this is right for the intended customer base.]",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [`You can reach us at ${CONTACT_EMAIL}.`],
    },
  ],
};
