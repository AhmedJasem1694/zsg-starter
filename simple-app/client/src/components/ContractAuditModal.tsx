import { useQuery } from "@tanstack/react-query";
import {
  X, Upload, Play, ShieldCheck, Tag, AlertTriangle, CheckCircle, XCircle,
  MessageSquare, GraduationCap, Flag, FileCheck, GitBranch, Loader2, ClipboardList,
} from "lucide-react";
import { getContractAudit, type ContractAuditEvent } from "../lib/api";
import { formatDateTime } from "../lib/dateUtils";
import { CLAUSE_LABELS, type ClauseCategory } from "../lib/types";
import { BRAND } from "@/lib/brandCopy";

// ── Per-contract audit history modal ──────────────────────────────────────────
// Chronological timeline of everything that happened to one agreement: what
// Zane recommended, RAG assignments, human decisions and captured reasons,
// escalations, outcome capture, and version movement. Read-only view over the
// per-contract audit endpoint; the system-wide Audit Trail is separate.

function clauseLabel(cat: string | null): string | null {
  if (!cat) return null;
  return CLAUSE_LABELS[cat as ClauseCategory] ?? cat.replace(/_/g, " ");
}

const RAG_PILL: Record<string, string> = {
  RED:   "bg-severity-red-surface text-severity-red",
  AMBER: "bg-severity-amber-surface text-severity-amber",
  GREEN: "bg-severity-green-surface text-severity-green",
  GREY:  "bg-surface-sunken text-label-ink",
};

interface EventPresentation {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  lines: string[];
}

function present(e: ContractAuditEvent): EventPresentation {
  const d = e.detail ?? {};
  const clause = clauseLabel(e.clauseCategory);
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

  switch (e.action) {
    case "contract_uploaded":
      return {
        icon: <Upload size={13} className="text-info-ink" />, iconBg: "bg-info-tint",
        title: "Contract uploaded",
        lines: [str(d.originalName) ?? ""].filter(Boolean) as string[],
      };
    case "review_started":
      return { icon: <Play size={13} className="text-label-ink" />, iconBg: "bg-surface-sunken", title: `${BRAND} review started`, lines: [] };
    case "pii_anonymisation_started":
      return { icon: <ShieldCheck size={13} className="text-label-ink" />, iconBg: "bg-surface-sunken", title: "PII anonymisation started", lines: [] };
    case "pii_anonymisation_completed":
      return {
        icon: <ShieldCheck size={13} className="text-severity-green" />, iconBg: "bg-severity-green-surface",
        title: "PII anonymisation completed",
        lines: [typeof d.entitiesDetected === "number" ? `${d.entitiesDetected} entities protected` : ""].filter(Boolean) as string[],
      };
    case "rag_status_assigned": {
      const from = str(d.overrideFrom);
      const to = str(d.overrideTo);
      if (from && to) {
        return {
          icon: <Tag size={13} className="text-severity-amber" />, iconBg: "bg-severity-amber-surface",
          title: `${clause ?? "Clause"} status overridden: ${from} to ${to}`,
          lines: [str(d.reason) ? `Reason: ${str(d.reason)}` : ""].filter(Boolean) as string[],
        };
      }
      const rag = e.ragStatus ?? "GREY";
      return {
        icon: <Tag size={13} className={rag === "RED" ? "text-severity-red" : rag === "AMBER" ? "text-severity-amber" : rag === "GREEN" ? "text-severity-green" : "text-label-ink"} />,
        iconBg: rag === "RED" ? "bg-severity-red-surface" : rag === "AMBER" ? "bg-severity-amber-surface" : rag === "GREEN" ? "bg-severity-green-surface" : "bg-surface-sunken",
        title: `${BRAND} assessed ${clause ?? "a clause"}`,
        lines: [
          d.escalationRequired ? `Escalation required${e.escalationTrigger ? `: ${e.escalationTrigger}` : ""}` : "",
          str(d.confidenceLabel) ? `Confidence: ${str(d.confidenceLabel)}` : "",
        ].filter(Boolean) as string[],
      };
    }
    case "contradiction_detected":
      return {
        icon: <AlertTriangle size={13} className="text-severity-amber" />, iconBg: "bg-severity-amber-surface",
        title: "Contradiction detected between clauses",
        lines: [str(d.description) ?? str(d.summary) ?? ""].filter(Boolean) as string[],
      };
    case "review_completed":
      return {
        icon: <CheckCircle size={13} className="text-severity-green" />, iconBg: "bg-severity-green-surface",
        title: `${BRAND} review completed`,
        lines: [
          [typeof d.redCount === "number" ? `${d.redCount} red` : "", typeof d.amberCount === "number" ? `${d.amberCount} amber` : "", typeof d.greenCount === "number" ? `${d.greenCount} green` : ""].filter(Boolean).join(", "),
        ].filter(Boolean) as string[],
      };
    case "review_failed":
      return {
        icon: <XCircle size={13} className="text-severity-red" />, iconBg: "bg-severity-red-surface",
        title: "Review failed",
        lines: [str(d.error) ?? ""].filter(Boolean) as string[],
      };
    case "feedback_accepted":
      return { icon: <CheckCircle size={13} className="text-severity-green" />, iconBg: "bg-severity-green-surface", title: `Accepted ${BRAND}'s recommendation${clause ? ` on ${clause}` : ""}`, lines: [] };
    case "feedback_edited":
      return { icon: <MessageSquare size={13} className="text-info-ink" />, iconBg: "bg-info-tint", title: `Edited the suggested language${clause ? ` on ${clause}` : ""}`, lines: [] };
    case "feedback_escalated":
      return { icon: <AlertTriangle size={13} className="text-severity-amber" />, iconBg: "bg-severity-amber-surface", title: `Escalated for approval${clause ? `: ${clause}` : ""}`, lines: [e.escalationTrigger ? `Trigger: ${e.escalationTrigger}` : ""].filter(Boolean) as string[] };
    case "feedback_dismissed":
      return { icon: <XCircle size={13} className="text-label-ink" />, iconBg: "bg-surface-sunken", title: `Dismissed the flag${clause ? ` on ${clause}` : ""}`, lines: [] };
    case "teach_zane_correction":
      return { icon: <GraduationCap size={13} className="text-info-ink" />, iconBg: "bg-info-tint", title: `Analysis corrected via Teach ${BRAND}${clause ? ` on ${clause}` : ""}`, lines: [] };
    case "false_positive_marked":
      return { icon: <Flag size={13} className="text-label-ink" />, iconBg: "bg-surface-sunken", title: `Marked as false positive${clause ? `: ${clause}` : ""}`, lines: [] };
    case "contract_outcome_captured":
      return {
        icon: <FileCheck size={13} className="text-severity-green" />, iconBg: "bg-severity-green-surface",
        title: `Outcome recorded: ${str(d.outcome) ?? "signed"}`,
        lines: [],
      };
    case "decision_captured": {
      const action = str(d.humanAction);
      const reason = str(d.reasonText) ?? str(d.overrideReason);
      const reasonCat = str(d.reasonCategory);
      return {
        icon: <MessageSquare size={13} className="text-info-ink" />, iconBg: "bg-info-tint",
        title: `Decision${clause ? ` on ${clause}` : ""}: ${action ?? "recorded"}${str(d.zaneRecommendation) ? ` (${BRAND} recommended ${str(d.zaneRecommendation)})` : ""}`,
        lines: [
          str(d.finalPosition) ? `Position: ${str(d.finalPosition)}` : "",
          reasonCat ? `Reason: ${reasonCat}${reason ? ` - ${reason}` : ""}` : reason ? `Reason: ${reason}` : "",
        ].filter(Boolean) as string[],
      };
    }
    case "escalation_triggered":
      return {
        icon: <AlertTriangle size={13} className="text-severity-amber" />, iconBg: "bg-severity-amber-surface",
        title: `Routed to ${str(d.role) ?? "an approver"} for approval${clause ? `: ${clause}` : ""}`,
        lines: [str(d.reason) ?? ""].filter(Boolean) as string[],
      };
    case "escalation_email_sent":
      return {
        icon: <MessageSquare size={13} className="text-label-ink" />, iconBg: "bg-surface-sunken",
        title: `Approval request sent to ${str(d.recipient) ?? "the approver"}`,
        lines: [],
      };
    case "approval_granted":
      return {
        icon: <CheckCircle size={13} className="text-severity-green" />, iconBg: "bg-severity-green-surface",
        title: `Approved by ${str(d.approverName) ?? "approver"} (${str(d.role) ?? "approver"})${clause ? `: ${clause}` : ""}`,
        lines: [str(d.reason) ? `Reason: ${str(d.reason)}` : ""].filter(Boolean) as string[],
      };
    case "approval_rejected":
      return {
        icon: <XCircle size={13} className="text-severity-red" />, iconBg: "bg-severity-red-surface",
        title: `Rejected by ${str(d.approverName) ?? "approver"} (${str(d.role) ?? "approver"})${clause ? `: ${clause}` : ""}`,
        lines: [str(d.reason) ? `Reason: ${str(d.reason)}` : ""].filter(Boolean) as string[],
      };
    case "uploaded_as_new_version":
      return { icon: <GitBranch size={13} className="text-info-ink" />, iconBg: "bg-info-tint", title: `Uploaded as a new version of ${str(d.parentName) ?? "an earlier version"}`, lines: [] };
    case "new_version_uploaded":
      return { icon: <GitBranch size={13} className="text-info-ink" />, iconBg: "bg-info-tint", title: `New version uploaded: ${str(d.childName) ?? "a later version"}`, lines: [] };
    case "contract_deleted":
      return { icon: <XCircle size={13} className="text-label-ink" />, iconBg: "bg-surface-sunken", title: "Contract deleted", lines: [] };
    default:
      return {
        icon: <ClipboardList size={13} className="text-label-ink" />, iconBg: "bg-surface-sunken",
        title: e.action.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
        lines: [],
      };
  }
}

export default function ContractAuditModal({
  documentId,
  documentName,
  onClose,
}: {
  documentId: string;
  documentName?: string;
  onClose: () => void;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["contract-audit", documentId],
    queryFn: () => getContractAudit(documentId),
    // An audit view must reflect the action the user just took: always refetch
    // when the modal opens rather than serving the app-wide 30s stale cache.
    staleTime: 0,
    refetchOnMount: "always",
  });

  const events = data?.events ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 py-8" onClick={onClose}>
      <div
        className="theme-light bg-surface-card border border-line rounded-xl shadow-soft max-w-2xl w-full max-h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-title-ink">Audit history</div>
            <div className="text-xs text-label-ink mt-0.5 truncate">{data?.documentName ?? documentName ?? ""}</div>
          </div>
          <button onClick={onClose} className="text-label-ink hover:text-title-ink transition-colors shrink-0" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Timeline */}
        <div className="px-6 py-5 overflow-y-auto">
          {isLoading && (
            <div className="py-10 text-center text-sm text-label-ink flex items-center justify-center gap-2">
              <Loader2 size={14} className="animate-spin" /> Loading history…
            </div>
          )}
          {isError && (
            <div className="py-10 text-center text-sm text-severity-red">Could not load the audit history. Try again.</div>
          )}
          {!isLoading && !isError && events.length === 0 && (
            <div className="py-10 text-center text-sm text-label-ink">No recorded history for this contract yet.</div>
          )}

          {events.length > 0 && (
            <ol className="relative border-l border-line ml-3 space-y-5">
              {events.map((e) => {
                const p = present(e);
                return (
                  <li key={e.id} className="relative pl-6">
                    <span className={`absolute -left-[13px] top-0 w-[26px] h-[26px] rounded-full border-2 border-white ${p.iconBg} flex items-center justify-center`}>
                      {p.icon}
                    </span>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium text-title-ink">{p.title}</span>
                      {e.ragStatus && !String(e.action).startsWith("feedback") && (
                        <span className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${RAG_PILL[e.ragStatus] ?? RAG_PILL.GREY}`}>
                          {e.ragStatus}
                        </span>
                      )}
                    </div>
                    {p.lines.map((line, i) => (
                      <div key={i} className="text-xs text-label-ink mt-0.5 leading-relaxed">{line}</div>
                    ))}
                    <div className="text-[11px] text-label-ink font-mono mt-1">{formatDateTime(e.at)}</div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
