import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CheckSquare, CheckCircle, XCircle, ChevronRight, Clock, AlertTriangle } from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import { getApprovals, type ApprovalListItem } from "../lib/api";
import { formatDateTime } from "../lib/dateUtils";
import { CLAUSE_LABELS, type ClauseCategory } from "../lib/types";
import { SkeletonList } from "../components/Skeleton";
import { useListKeys } from "../hooks/useListKeys";

// ── Approvals queue ───────────────────────────────────────────────────────────
// The receiving half of the escalation flow: contracts waiting on a decision,
// grouped by the approver role they were routed to.

const ROLE_LABELS: Record<string, string> = {
  CFO: "CFO",
  BOARD: "Board",
  GC: "GC",
  LEGAL: "Legal",
};

function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

function clauseLabel(cat: string | null): string | null {
  if (!cat) return null;
  return CLAUSE_LABELS[cat as ClauseCategory] ?? cat.replace(/_/g, " ");
}

function fmtValue(value: number | null, currency: string): string {
  if (value == null || value === 0) return "Value not stated";
  const symbol = currency === "GBP" || !currency ? "£" : `${currency} `;
  return `${symbol}${value.toLocaleString("en-GB")}`;
}

function PendingRow({ a }: { a: ApprovalListItem }) {
  return (
    <Link
      to={`/app/legal/approvals/${a.id}`}
      data-list-item
      className="flex items-center gap-4 px-5 py-4 rounded-xl border border-line bg-surface-card shadow-sm hover:border-line-strongest transition-colors duration-base group"
    >
      <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
        <Clock size={14} className="text-severity-amber" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-bold text-title-ink truncate">{a.counterpartyName || a.documentName}</span>
          <span className="text-xs text-label-ink">{fmtValue(a.contractValue, a.currency)}</span>
          {a.clauseCategory && (
            <span className="text-xs text-label-ink">· {clauseLabel(a.clauseCategory)}</span>
          )}
        </div>
        <div className="text-xs text-label-ink mt-0.5 truncate">{a.reason || "Routed for approval"}</div>
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded bg-suggest-tint text-suggest-deep shrink-0">
        {roleLabel(a.routedToRole)}
      </span>
      <span className="text-xs font-semibold text-title-ink shrink-0 group-hover:translate-x-0.5 transition-transform">
        Decide →
      </span>
    </Link>
  );
}

function ResolvedRow({ a }: { a: ApprovalListItem }) {
  const approved = a.status === "APPROVED";
  return (
    <Link
      to={`/app/legal/approvals/${a.id}`}
      data-list-item
      className="flex items-center gap-4 px-5 py-3 rounded-lg border border-line bg-surface-card hover:bg-surface-page transition-colors duration-base"
    >
      {approved
        ? <CheckCircle size={14} className="text-severity-green shrink-0" />
        : <XCircle size={14} className="text-severity-red shrink-0" />}
      <div className="flex-1 min-w-0 flex items-baseline gap-2">
        <span className="text-sm font-medium text-title-ink truncate">{a.counterpartyName || a.documentName}</span>
        <span className="text-xs text-label-ink truncate">
          {approved ? "Approved" : "Rejected"} by {a.decidedByName || "unknown"} ({roleLabel(a.deciderRole || a.routedToRole)})
        </span>
      </div>
      <span className="text-[11px] text-label-ink font-mono shrink-0">{a.decidedAt ? formatDateTime(a.decidedAt) : ""}</span>
      <ChevronRight size={13} className="text-label-ink shrink-0" />
    </Link>
  );
}

export default function Approvals() {
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const listRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["approvals"],
    queryFn: () => getApprovals(),
    refetchInterval: 30000,
  });

  const all = data?.approvals ?? [];
  const roles = Array.from(new Set(all.map((a) => a.routedToRole)));
  const filtered = roleFilter === "ALL" ? all : all.filter((a) => a.routedToRole === roleFilter);
  const pending = filtered.filter((a) => a.status === "PENDING");
  const resolved = filtered.filter((a) => a.status !== "PENDING");

  // Off while the queue is loading or empty: keys that do nothing read as
  // broken, and the hint below is hidden on the same condition.
  const navigable = filtered.length > 0;
  useListKeys(listRef, { enabled: navigable });

  return (
    <AppLayout>
      <div className="theme-light min-h-full bg-background">
        <div ref={listRef} className="px-6 py-10 max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex items-center gap-3">
            <CheckSquare size={22} className="text-accent-ink" />
            <div>
              <h1 className="t-page-title">Approvals</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Contracts waiting on an approver's decision before they can proceed.
              </p>
            </div>
            {navigable && (
              <p className="ml-auto text-xs text-label-ink hidden sm:block">
                <kbd className="kbd">j</kbd> <kbd className="kbd">k</kbd> to move
              </p>
            )}
          </div>

          {/* Notification status. An approval nobody was told about is the one
              failure mode that looks identical to everything working. */}
          {data?.emailStatus && !data.emailStatus.configured && (
            <div className="rounded-xl border border-severity-amber-surface bg-severity-amber-surface px-4 py-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={15} className="text-severity-amber shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <span className="font-semibold text-severity-amber">Email notification is not configured.</span>
                  <span className="text-severity-amber/90">
                    {" "}Approvals below are recorded and audited, but no approver has been emailed.
                    Set {data.emailStatus.missing.join(" and ")} in the server environment to enable sending.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Role filter */}
          <div className="flex items-center gap-1.5">
            {["ALL", ...roles].map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors ${
                  roleFilter === r
                    ? "border-accent-ink bg-accent-ink text-white"
                    : "border-line bg-white text-label-ink hover:text-title-ink"
                }`}
              >
                {r === "ALL" ? "All roles" : roleLabel(r)}
              </button>
            ))}
          </div>

          {/* Pending */}
          <div className="space-y-3">
            <h2 className="t-section-label">
              Awaiting decision {pending.length > 0 && `(${pending.length})`}
            </h2>
            {isLoading && <SkeletonList rows={3} label="Loading approvals" />}
            {isError && (
              <div className="card px-5 py-10 text-center text-sm text-severity-red">Could not load the approvals queue. Try again.</div>
            )}
            {!isLoading && !isError && pending.length === 0 && (
              <div className="card px-5 py-10 text-center space-y-2">
                <CheckCircle size={20} className="text-severity-green mx-auto" />
                <div className="text-sm font-medium">Nothing waiting for approval.</div>
                <div className="text-xs text-muted-foreground">Escalated clauses appear here, routed to the right approver.</div>
              </div>
            )}
            <div className="space-y-2">
              {pending.map((a) => <PendingRow key={a.id} a={a} />)}
            </div>
          </div>

          {/* Resolved */}
          {resolved.length > 0 && (
            <div className="space-y-3">
              <h2 className="t-section-label">Decided</h2>
              <div className="space-y-2">
                {resolved.map((a) => <ResolvedRow key={a.id} a={a} />)}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
