import { BRAND, SUPPORT_EMAIL } from "@/lib/brandCopy";
/**
 * Security page copy, in one place.
 *
 * This page was rewritten because almost none of it was true. Of nineteen
 * claims checked against the codebase, twelve were false: encryption at rest,
 * encrypted backups, key management, role-based access control, a bcrypt cost
 * factor, in-memory document processing, secure deletion on off-boarding,
 * self-hosting, customer-supplied API keys, UK/EU data residency, provider
 * retention terms, and "secrets never hardcoded".
 *
 * The rule for this file is the rule for the whole public site: every sentence
 * that states what Zane does maps to an entry in ALLOWED_CLAIMS. What is new
 * here is the second half, NOT_DONE. A security page for an early product is
 * more useful to a general counsel when it says what is missing, and the
 * absences are the exact things a buyer would otherwise assume. Each one maps
 * to a NOT_YET_CLAIMS entry so it cannot quietly return as a feature.
 *
 * Before adding anything to TODAY, open the claim it rests on and check the
 * code still says what the claim says.
 *
 * ── Positions, not promises ────────────────────────────────────────────────
 *
 * Every claim about what happens to contract text around a model call is
 * written as a position, in one shape: "Our position on <inputs | outputs |
 * transport | training>", then "What we do:" and "What we do not control:".
 *
 * The shape is doing real work and is not a stylistic preference. Each of
 * these questions has a half that is ours and implemented, and a half that
 * belongs to a provider we have no agreement with. Writing them as one
 * sentence is how a true control turns into a promise about somebody else's
 * behaviour, which is how twelve of the nineteen original claims on this page
 * came to be false. Splitting them means the reader can see where our
 * guarantee stops, which is the only honest thing to show them.
 *
 * Both halves map to the register. The "what we do" half names an entry in
 * ALLOWED_CLAIMS, through `claims`; the "what we do not control" half names
 * one in NOT_YET_CLAIMS, through `notYet`. An absolute with neither is the
 * thing to look for when reviewing this file: "we do not train on your
 * documents" sat here for weeks mapping to nothing, and was only backed once
 * ALLOWED_CLAIMS.no-model-training was written against the code.
 */

export interface SecurityPoint {
  title: string;
  body: string;
  /** Ids from ALLOWED_CLAIMS this point depends on. */
  claims: string[];
}

export interface Absence {
  title: string;
  body: string;
  /** Id from NOT_YET_CLAIMS that records why this must not be claimed. */
  notYet: string;
  /**
   * Ids from ALLOWED_CLAIMS, where an absence has a true half stated beside it.
   *
   * Only the positions need this. "Our position on training" is two sentences
   * in one entry: what we do, which is a claim and has to map to the register
   * like any other, and what we do not control, which is the NOT_YET_CLAIMS
   * half. Before this field the first sentence mapped to nothing and read as
   * an unbacked absolute, which is the exact failure the register exists to
   * catch.
   */
  claims?: string[];
}

export const SECURITY_PAGE = {
  nav: {
    links: [
      { to: "/", label: "Home" },
      { to: "/case-study", label: "Worked example" },
      { to: "/resources", label: "Resources" },
      { to: "/security", label: "Security" },
    ],
    signInLabel: "Sign in",
    signInHref: "/login",
    /**
     * Kept as it was. /register is a live route rendering the Register page.
     * Worth noting that a self-serve sign-up sits awkwardly beside the
     * homepage, which says onboarding is done personally and asks for a
     * conversation. That is a product question, not a copy fix, so the button
     * stays until someone decides which of the two is right.
     */
    ctaLabel: "Get started",
    ctaHref: "/register",
  },

  hero: {
    eyebrow: "Security",
    headline: "What happens to your contracts, precisely.",
    body: `${BRAND} is early and privately piloted. This page describes what the product does today and, below that, what it does not do. Where something is not built, it says so rather than describing the intention.`,
  },

  today: {
    heading: "What the product does today",
    subheading: "Each of these is implemented and can be shown in the code.",
  },

  /** Verified against the codebase on 25 October 2026. */
  TODAY: [
    {
      title: "Our position on inputs",
      body: `What we do: party names, emails, phone numbers, postcodes and bank identifiers are replaced with placeholders before text leaves the server, and restored afterwards. The reversal map is stored by ${BRAND} and is not returned to the browser. That control is ours and it is implemented, under ALLOWED_CLAIMS.anonymisation. What we do not control: the contract text itself still reaches the provider, with the placeholders in place. Anonymisation reduces what is exposed; it does not stop the clause language being read.`,
      claims: ["anonymisation"],
    },
    {
      /**
       * The one place on this page where "never" is right, and it has to earn
       * it. ALLOWED_CLAIMS.source-text-integrity carries a limit the body now
       * states: stored text is not byte-identical to the file. A reader who
       * takes "never rewritten" as "byte-identical" is owed the two places it
       * is not, because they would otherwise find out by diffing.
       */
      title: "Our position on outputs",
      body: "What we do: clause text is taken from your document, not from model output. The model that sorts clauses returns positions in the text, never the text itself, and stored clauses are not updated afterwards. The word never is used there deliberately and is the one ALLOWED_CLAIMS.source-text-integrity uses, because it is a property of the code rather than an intention. Two things it does not mean: the stored text is not byte-identical to your file, because runs of notice addresses are replaced with a placeholder when the document is parsed and a name comes back from anonymisation with the casing it was first seen in. The uploaded file itself is untouched. What we do not control: the suggested fallback wording a review offers you is model output, and is meant to be read and edited rather than pasted.",
      claims: ["source-text-integrity"],
    },
    {
      title: "Our position on transport",
      body: `What we do: text travels as an ordinary message in a single request. ${BRAND} uses no prompt caching, so nothing is held between calls on our side, under ALLOWED_CLAIMS.llm-transport. What we do not control: that entry describes what ${BRAND} sends, not what happens to it on arrival. See our position on training below.`,
      claims: ["llm-transport"],
    },
    {
      title: "Nothing is sent to an analytics service",
      body: "There is no telemetry, no analytics and no external logging in the product. Logs go to the server console and record lengths, counts and categories rather than the text of your contracts.",
      claims: ["no-telemetry"],
    },
    {
      title: "Uploads are stored under randomised names",
      body: "A file is written under a generated identifier rather than the name it arrived with, so the directory listing does not disclose counterparties or deal names. The original name is kept in the database for display.",
      claims: ["file-naming"],
    },
    {
      title: "Every significant action is recorded",
      body: "Uploads, reviews, decisions, escalations and approvals are written to an audit trail, readable across the business and per contract, with the reason captured on every approval decision.",
      claims: ["audit-trail", "approval-decision"],
    },
    {
      title: "Your contracts are stored and processed in the EEA",
      body: "The database and the uploaded files are both held in the Netherlands, and the application that processes them runs there too. Contract text is still sent to the model providers during a review, and those are United States companies, so a review involves a transfer out of the EEA even though nothing is stored outside it.",
      claims: ["data-residency"],
    },
    {
      title: "Not tied to one model vendor",
      body: "Model calls are routed per task through a single client, so the provider behind a given task can change without changing the product.",
      claims: ["model-routing"],
    },
  ] as SecurityPoint[],

  notDone: {
    heading: `What ${BRAND} does not do`,
    subheading:
      "Plainly, because a buyer would reasonably assume otherwise. Ask for any of these and the answer will be a date, not a yes.",
  },

  NOT_DONE: [
    {
      title: "No certifications",
      body: `${BRAND} holds no ISO 27001, SOC 2 or Cyber Essentials certification, and there is no penetration test report. None of these is in progress.`,
      notYet: "certifications",
    },
    {
      title: `No encryption at rest by ${BRAND}`,
      body: "The application encrypts nothing itself. Uploaded files and extracted clause text are stored as ordinary data, protected by the hosting platform and by access control rather than by cryptography we apply.",
      notYet: "encryption-at-rest",
    },
    {
      title: "Backups are tested for the database, not for your files",
      /**
       * "which is the test most providers describe but have not run" has
       * gone. It is a claim about other companies' operations, unverifiable
       * from here, and it was doing the one thing this page exists not to do.
       * NOT_YET_CLAIMS.backups is also precise that the restore was rehearsed
       * into a clean instance rather than performed on production under
       * failure, so the body now says which it was.
       */
      body: "The database is backed up automatically every day, the last seven are kept, and they go to storage in Amsterdam rather than to the same disk as the database. Your uploaded files are copied there daily too. A restore has been rehearsed and checked: a backup was rebuilt into a clean instance and every record counted back against production. That is a rehearsal, not a recovery performed on production under failure, and the difference is worth stating. What has not been tested at all is recovering the uploaded files from their copies, and there is no disaster recovery plan, no recovery time objective and no geographic redundancy beyond the single backup location.",
      notYet: "backups",
    },
    {
      /**
       * The "what we do" half used to read "we do not train on your documents,
       * and nothing in the product feeds them to a model for that purpose",
       * which mapped to no register entry at all: an absolute, on the page
       * whose whole purpose is not to carry any. It is now
       * ALLOWED_CLAIMS.no-model-training, added after checking that
       * openrouter.ts makes two outbound calls and neither is a training one,
       * and that nothing in server/ or shared/ fine-tunes anything.
       *
       * The sentence about what anyone else is describing has gone. It was a
       * statement about other vendors' products, which nothing here can
       * verify, and it is the only kind of claim this page had left.
       */
      title: "Our position on training",
      body: `What we do: no part of the product trains a model on your contracts. The only thing sent to a provider is the text of one request, and that request is a review or a draft. What we do not control, and this is the gap: ${BRAND} sends no retention or training instruction with it, so what happens to the text after it arrives is governed by that provider\u2019s own terms, and OpenRouter brokers to more than one upstream. NOT_YET_CLAIMS.provider-retention is why this is a position and not a promise. We will not tell you your contracts are never trained on, because we have not agreed anything with anyone that would make that true.`,
      notYet: "provider-retention",
      claims: ["no-model-training", "llm-transport"],
    },
    {
      title: "No role-based access control",
      body: "Any signed-in member of your company can act on anything in your account, including recording an approval decision routed to someone else. Roles are shown in the record; they do not restrict what a person can do.",
      notYet: "rbac",
    },
    {
      title: "No self-hosting, no bring-your-own keys",
      body: `${BRAND} runs as a hosted service with its own model credentials. There is no deployment you can run yourself and no way to supply your own provider keys.`,
      notYet: "self-hosting",
    },
    {
      title: "No automated deletion",
      body: "Contracts can be deleted from the library in the product. Removing an account and everything attached to it is a manual request to a person, not a button, and no deletion window is promised.",
      notYet: "offboarding-deletion",
    },
  ] as Absence[],

  processing: {
    heading: "Personal data and GDPR",
    body: `Contracts contain personal data, and ${BRAND} processes it to review them: names, contact details and anything else the document happens to carry. Anonymisation runs before any model call. A data processing agreement can be discussed as part of a pilot conversation rather than being offered as a standard document today.`,
    noteBefore: "Full data-processing details on request:",
    email: `${SUPPORT_EMAIL}`,
  },

  disclosure: {
    heading: "Reporting a vulnerability",
    /**
     * The old version promised acknowledgement within 24 hours and a fix
     * timeline within 72. One person is building Zane and no on-call rota
     * exists, so that was a service level nobody was holding.
     */
    body: `If you find a security problem, please report it to the address below rather than disclosing it publicly. Reports are read by the person building ${BRAND} and answered directly.`,
    email: `${SUPPORT_EMAIL}`,
  },

  footer: {
    copyright: `2026 ${BRAND}`,
    links: [
      { to: "/", label: "Home" },
      { to: "/resources", label: "Resources" },
    ],
  },
};
