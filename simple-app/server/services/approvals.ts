import { pb } from "../pb.js";
import { audit } from "./auditLogger.js";
import { sendApprovalRequestEmail, activeTransport, emailBlocker } from "./emailService.js";
import { companyBrand } from "../lib/companyBrand.js";

// ── Approval request creation ─────────────────────────────────────────────────
// One PENDING approval_requests record per routed escalation. Called from the
// review pipeline (rule-based escalations), the feedback ESCALATED action, and
// the demo seed. Deduplicates so re-escalating the same clause to the same
// role never produces a second pending item, writes an escalation_triggered
// audit entry carrying the contract id, and attempts the approver
// notification email. The notification is a no-op until outbound email is
// configured; the transport is Resend, with SMTP only as a fallback.

export interface CreateApprovalParams {
  documentId:     string;
  resultId?:      string;
  clauseCategory?: string;
  role:           string;   // CFO | BOARD | GC | ...
  reason:         string;   // plain-English routing reason shown to the approver
  requestedBy?:   string;   // requester email
  /** Set false when the caller already sent its own escalation email. */
  notify?:        boolean;
}

export async function createApprovalRequest(p: CreateApprovalParams): Promise<string | null> {
  try {
    const doc = await pb.collection("uploaded_documents").getOne(p.documentId).catch(() => null);
    if (!doc) return null;
    const companyId = doc["company"] as string;
    if (!companyId) {
      console.warn(`[approvals] Document ${p.documentId} has no company, skipping approval request`);
      return null;
    }

    // clauseCategory can be user-authored text on custom playbook rules:
    // strip quote characters before interpolating into the filter so a quoted
    // category can neither break the query nor alter its scope.
    const safeCategory = (p.clauseCategory ?? "").replace(/["'\\]/g, "");
    const clauseFilter = safeCategory ? ` && clauseCategory = "${safeCategory}"` : "";
    const existing = await pb.collection("approval_requests").getFullList({
      filter: `document = "${p.documentId}" && routedToRole = "${p.role}" && status = "PENDING"${clauseFilter}`,
    }).catch(() => []);
    if (existing.length > 0) {
      // A pipeline-created request carries no requester; a later human
      // escalation of the same clause should still get the decision email.
      if (p.requestedBy && !existing[0]["requestedBy"]) {
        await pb.collection("approval_requests").update(existing[0].id, { requestedBy: p.requestedBy }).catch(() => null);
      }
      return existing[0].id;
    }

    const rec = await pb.collection("approval_requests").create({
      company:        companyId,
      document:       p.documentId,
      result:         p.resultId ?? "",
      clauseCategory: p.clauseCategory ?? "",
      routedToRole:   p.role,
      reason:         p.reason,
      requestedBy:    p.requestedBy ?? "",
      status:         "PENDING",
    });

    await audit({
      action: "escalation_triggered",
      entityType: "approval_request",
      entityId: rec.id,
      companyId,
      detail: {
        documentId: p.documentId,
        role: p.role,
        reason: p.reason,
        clauseCategory: p.clauseCategory ?? "",
        contractName: doc["originalName"] ?? "",
      },
    });

    if (p.notify === false) return rec.id;

    // Approver notification: resolve the configured contact for this role.
    const contacts = await pb.collection("approval_contacts").getFullList({
      filter: `company = "${companyId}" && role = "${p.role}"`,
    }).catch(() => []);
    const contact = contacts[0];
    if (contact?.["email"] && contact?.["name"]) {
      const sent = await sendApprovalRequestEmail({
        to: { name: contact["name"] as string, email: contact["email"] as string },
        role: p.role,
        contractName: (doc["originalName"] as string) ?? "Contract",
        counterpartyName: (doc["counterpartyName"] as string) ?? "",
        contractValue: (doc["contractValue"] as number) ?? null,
        currency: (doc["currency"] as string) ?? "GBP",
        reason: p.reason,
        approvalId: rec.id,
        // Whose name is on the email and which host its link lands on. Taken
        // from the company rather than from a request, because this is also
        // reached from the inbound-email pipeline, where there is no request.
        brand: (await companyBrand(companyId)).brand,
      });
      /**
       * Record the outcome either way. A silently undelivered approval request
       * is worse than a visible failure: the approver waits for an email that
       * never came and the audit trail implies nothing was ever attempted.
       *
       * The reason used to be a two-way guess from whether a key was set:
       * "SMTP not configured" or "send failed". Both were wrong in their own
       * way. The first named SMTP on a deployment that sends through Resend,
       * and the second was what a rejected credential recorded, which reads
       * as a transient fault to whoever opens the record months later and is
       * actually a standing misconfiguration.
       *
       * emailBlocker() distinguishes them, and only costs a network call once
       * per fifteen minutes. Reaching it means a send has already failed, so
       * the cost is paid in an error path, not a hot one.
       */
      const blocker = sent ? null : await emailBlocker();
      const reason = sent ? undefined : (blocker ?? "send failed with email otherwise working");

      await audit({
        action: sent ? "escalation_email_sent" : "escalation_email_failed",
        entityType: "approval_request",
        entityId: rec.id,
        companyId,
        detail: {
          documentId: p.documentId,
          role: p.role,
          recipient: contact["email"],
          ...(sent ? {} : { reason, transport: activeTransport() }),
        },
      });
      if (!sent) {
        console.warn(`[approvals] Approval ${rec.id} created but the ${p.role} was NOT notified: ${reason}`);
      }
    } else {
      console.warn(`[approvals] Approval ${rec.id} created but no ${p.role} contact is configured, so nobody was notified`);
    }

    return rec.id;
  } catch (err) {
    // Approval creation must never break the calling flow (review pipeline or
    // feedback save).
    console.error("[approvals] Failed to create approval request:", (err as Error)?.message);
    return null;
  }
}
