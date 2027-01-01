import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Save, BarChart2, BookOpen, Sparkles, Loader2, Plus, X, Star, TrendingUp, AlertOctagon, CheckCircle, Shield, AlertTriangle, FileText, Brain, ArrowRight } from "lucide-react";
import { getPlaybookRules, updatePlaybookRule, getFeedbackPatterns, generatePlaybookSuggestion, createPlaybookRule, getPlaybookDriftSuggestions, getCompanyRules, approveCompanyRule, rejectCompanyRule, updateCompanyRuleText, getClauseOutcomesExtended, getCompany, getCounterpartyIntelligence, generateBriefing, getSynthesis, generateSynthesis } from "../lib/api";
import AppLayout from "../components/layout/AppLayout";
import { CLAUSE_LABELS, type ClauseCategory, type PlaybookRule, type ApprovalRole } from "../lib/types";
import type { ClauseOutcome, PlaybookDriftSuggestion, CompanyRule, ExtendedClauseOutcome, CounterpartyIntelligenceEntry } from "../lib/api";
import { useFeatureFlags } from "../contexts/FeatureFlagsContext";
import UpgradePrompt from "../components/UpgradePrompt";
import { BRAND } from "@/lib/brandCopy";

// ── Key clauses for demo highlight ───────────────────────────────────────────
// These are the 3 clause types that matter most in the majority of commercial contracts
const KEY_CLAUSE_CATEGORIES = ["LIABILITY_CAP", "INDEMNITY", "IP_OWNERSHIP"] as const;

const APPROVAL_OPTIONS = [
  { value: "",      label: "No approval needed" },
  { value: "LEGAL", label: "Legal team" },
  { value: "GC",    label: "General Counsel" },
  { value: "CFO",   label: "CFO" },
  { value: "BOARD", label: "Board" },
];

// ── Rule card ─────────────────────────────────────────────────────────────────

function RuleCard({ rule, outcome, counterpartyEntries, cpIntelEnabled }: { rule: PlaybookRule; outcome?: ClauseOutcome; counterpartyEntries?: CounterpartyIntelligenceEntry[]; cpIntelEnabled?: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PlaybookRule>(rule);
  const [saved, setSaved] = useState(false);
  const [suggestion, setSuggestion] = useState<{ preferredPosition: string; acceptableFallback: string; hardRedLine: string } | null>(null);
  const [showSuggestion, setShowSuggestion] = useState(false);
  const [suggestionLoading, setSuggestionLoading] = useState(false);
  const [cpOpen, setCpOpen] = useState(false);

  async function handleGenerateSuggestion() {
    setSuggestionLoading(true);
    try {
      const result = await generatePlaybookSuggestion(rule.clauseCategory, rule.workflowType);
      setSuggestion(result);
      setShowSuggestion(true);
    } finally {
      setSuggestionLoading(false);
    }
  }

  function applySuggestion() {
    if (!suggestion) return;
    setDraft((d) => ({
      ...d,
      preferredPosition: suggestion.preferredPosition,
      acceptableFallback: suggestion.acceptableFallback,
      hardRedLine: suggestion.hardRedLine,
    }));
    setShowSuggestion(false);
    setSuggestion(null);
  }

  const mut = useMutation({
    mutationFn: () => updatePlaybookRule(rule.id, {
      preferredPosition: draft.preferredPosition,
      acceptableFallback: draft.acceptableFallback,
      hardRedLine: draft.hardRedLine,
      approvalRequired: draft.approvalRequired,
      fallbackTemplate: draft.fallbackTemplate,
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playbook-rules"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const dirty = JSON.stringify(draft) !== JSON.stringify(rule);

  return (
    <div className="card overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-muted/30 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="text-sm font-semibold">{CLAUSE_LABELS[rule.clauseCategory as ClauseCategory]}</span>
          {/* Variance indicator */}
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted-foreground shrink-0">
            {outcome && outcome.total > 0 ? (
              <>
                <span className="text-foreground bg-severity-green-surface border border-severity-green-surface px-1.5 py-0.5 rounded-full">
                  Preferred {Math.round((outcome.greenCount / outcome.total) * 100)}%
                </span>
                <span className="text-foreground bg-severity-amber-surface border border-severity-amber-surface px-1.5 py-0.5 rounded-full">
                  Fallback {Math.round((outcome.amberCount / outcome.total) * 100)}%
                </span>
                <span className="text-foreground bg-severity-red-surface border border-severity-red-surface px-1.5 py-0.5 rounded-full">
                  Below fallback {Math.round((outcome.redCount / outcome.total) * 100)}%
                </span>
              </>
            ) : (
              <span className="bg-muted px-1.5 py-0.5 rounded-full text-muted-foreground">No outcomes yet</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {rule.approvalRequired && (
            <span className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full hidden sm:block">
              Escalates to {rule.approvalRequired}
            </span>
          )}
          {open ? <ChevronUp size={15} className="text-muted-foreground" /> : <ChevronDown size={15} className="text-muted-foreground" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-card-border px-5 pb-5 pt-4 space-y-4">

          {/* Outcome stats */}
          {outcome && outcome.total > 0 && (
            <div className="rounded-lg bg-muted/40 border border-border px-4 py-3 space-y-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Outcomes from your contracts</div>
              <div className="flex flex-wrap gap-3">
                {[
                  { label: "Reviewed",   val: outcome.total,     color: "" },
                  { label: "RED",        val: outcome.redCount,   color: "text-severity-red" },
                  { label: "AMBER",      val: outcome.amberCount, color: "text-severity-amber" },
                  { label: "GREEN",      val: outcome.greenCount, color: "text-severity-green" },
                  { label: "Accepted",   val: outcome.accepted,   color: "text-foreground" },
                  { label: "Escalated",  val: outcome.escalated,  color: "text-accent-ink" },
                ].map(({ label, val, color }) => val > 0 ? (
                  <div key={label} className="text-xs">
                    <span className={`font-semibold ${color}`}>{val}</span>
                    <span className="text-muted-foreground ml-1">{label}</span>
                  </div>
                ) : null)}
              </div>
              {outcome.accepted > 0 && outcome.redCount > 0 && (
                <p className="text-xs text-severity-amber">
                  You accepted {outcome.accepted} clause{outcome.accepted > 1 ? "s" : ""} that {BRAND} flagged as red.
                  Consider reviewing your position below.
                </p>
              )}
            </div>
          )}

          {/* CHANGE 3, Drift visualisation */}
          {outcome && outcome.total >= 3 && (() => {
            const avgSigned =
              outcome.greenCount >= outcome.redCount + outcome.amberCount
                ? "preferred"
                : outcome.amberCount > outcome.redCount
                ? "fallback"
                : "below_fallback";
            const firstFiveWords = (rule.preferredPosition ?? CLAUSE_LABELS[rule.clauseCategory as ClauseCategory] ?? rule.clauseCategory)
              .split(" ").slice(0, 5).join(" ");
            return (
              <div className="rounded-lg bg-surface-card border border-line px-4 py-3">
                <div className="flex items-center gap-6 text-xs">
                  <div>
                    <span className="text-muted-foreground">Written position: </span>
                    <span className="font-medium">{firstFiveWords}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Avg signed: </span>
                    <span className={avgSigned === "preferred" ? "text-severity-green font-semibold" : "text-severity-red font-semibold"}>
                      {avgSigned === "preferred" ? "Preferred position" : avgSigned === "fallback" ? "Fallback" : "Below fallback"}
                    </span>
                  </div>
                  {avgSigned !== "preferred" && (
                    <span className="text-[10px] bg-severity-red-surface text-foreground border border-severity-red-surface rounded px-2 py-0.5">Drifting below preferred</span>
                  )}
                  {avgSigned === "preferred" && (
                    <span className="text-[10px] bg-severity-green-surface text-foreground border border-severity-green-surface rounded px-2 py-0.5">Tracking to preferred</span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Feature 39 - Generate suggested position */}
          <div className="flex items-center gap-3">
            <button
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-suggest-border bg-suggest-tint text-foreground hover:bg-suggest-border transition-colors disabled:opacity-50"
              onClick={() => void handleGenerateSuggestion()}
              disabled={suggestionLoading}
            >
              {suggestionLoading ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
              {suggestionLoading ? "Generating…" : "Generate suggested position"}
            </button>
            <span className="text-[10px] text-muted-foreground">{BRAND} suggests a starting position based on market standards for your sector</span>
          </div>

          {/* Suggestion panel */}
          {showSuggestion && suggestion && (
            <div className="rounded-xl border border-suggest-border bg-surface-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={12} className="text-info-ink" />
                  <span className="text-xs font-semibold text-foreground">Suggested starting position</span>
                </div>
                <span className="text-[10px] text-muted-foreground bg-suggest-tint border border-suggest-border rounded px-2 py-0.5">
                  AI-generated. Review before saving.
                </span>
              </div>
              {[
                { label: "Preferred position",    value: suggestion.preferredPosition },
                { label: "Acceptable fallback",   value: suggestion.acceptableFallback },
                { label: "Hard red line",         value: suggestion.hardRedLine },
              ].map(({ label, value }) => (
                <div key={label} className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</div>
                  <div className="text-xs text-foreground leading-relaxed font-mono bg-suggest-tint rounded-lg px-3 py-2">{value}</div>
                </div>
              ))}
              <div className="flex gap-2 pt-1">
                <button
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-accent-ink text-white hover:bg-accent-ink-hover transition-colors"
                  onClick={applySuggestion}
                >
                  <Sparkles size={11} /> Use this suggestion
                </button>
                <button
                  className="text-xs px-3 py-1.5 text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => setShowSuggestion(false)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {[
            { field: "preferredPosition" as const, label: "Preferred position" },
            { field: "acceptableFallback" as const, label: "Acceptable fallback" },
            { field: "hardRedLine" as const, label: "Hard red line (non-negotiable)" },
            { field: "fallbackTemplate" as const, label: "Fallback wording template (optional)" },
          ].map(({ field, label }) => (
            <div key={field} className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</label>
              <textarea
                className="input min-h-[80px] resize-y text-sm font-mono"
                value={draft[field] ?? ""}
                onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
              />
            </div>
          ))}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Who approves exceptions?</label>
            <select
              className="input text-sm"
              value={draft.approvalRequired ?? ""}
              onChange={(e) => setDraft({ ...draft, approvalRequired: (e.target.value || undefined) as ApprovalRole | undefined })}
            >
              {APPROVAL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          {/* CHANGE 2, Counterparty intelligence, gated by the counterpartyIntelligence tier flag */}
          {cpIntelEnabled && (
          <div className="rounded-lg bg-surface-card border border-info-tint rounded-lg p-3">
            <button
              className="flex items-center justify-between w-full text-left"
              onClick={() => setCpOpen(!cpOpen)}
            >
              <span className="text-xs font-semibold text-foreground">
                Counterparty intelligence ({counterpartyEntries?.length ?? 0} counterparties tracked)
              </span>
              {cpOpen ? <ChevronUp size={12} className="text-muted-foreground" /> : <ChevronDown size={12} className="text-muted-foreground" />}
            </button>
            {cpOpen && (
              <div className="mt-3 space-y-3">
                {!counterpartyEntries || counterpartyEntries.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No counterparty data yet. This builds automatically as contracts are reviewed and outcomes logged.</p>
                ) : counterpartyEntries.map((entry) => (
                  <div key={entry.counterpartyName} className="space-y-0.5">
                    <Link to={`/app/legal/vendor/${encodeURIComponent(entry.counterpartyName)}`} className="text-xs font-semibold text-foreground hover:text-accent-ink hover:underline transition-colors">{entry.counterpartyName}</Link>
                    <div className="text-xs text-muted-foreground leading-relaxed">
                      Accepted our preferred position in {entry.accepted} of {entry.total} contracts.{" "}
                      Pushed back in {entry.pushedBack} of {entry.total}.{" "}
                      Typical counter: {entry.typicalOutcome}.
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            {saved && <span className="text-xs text-severity-green flex items-center gap-1">✓ Saved</span>}
            <button
              className="btn-primary gap-2 text-sm"
              onClick={() => mut.mutate()}
              disabled={!dirty || mut.isPending}
            >
              <Save size={13} />
              {mut.isPending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Add clause panel ──────────────────────────────────────────────────────────

function AddClausePanel({ workflowType, onSaved, startOpen }: { workflowType?: string; onSaved: () => void; startOpen?: string }) {
  const [open, setOpen] = useState(!!startOpen);
  const [clauseCategory, setClauseCategory] = useState(startOpen ?? "");
  const [preferredPosition, setPreferredPosition] = useState("");
  const [acceptableFallback, setAcceptableFallback] = useState("");
  const [hardRedLine, setHardRedLine] = useState("");
  const [fallbackTemplate, setFallbackTemplate] = useState("");
  const [approvalRequired, setApprovalRequired] = useState("");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleGenerate() {
    if (!clauseCategory.trim()) return;
    setGenerating(true);
    try {
      const result = await generatePlaybookSuggestion(clauseCategory, workflowType);
      setPreferredPosition(result.preferredPosition);
      setAcceptableFallback(result.acceptableFallback);
      setHardRedLine(result.hardRedLine);
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!clauseCategory.trim()) return;
    setSaving(true);
    try {
      await createPlaybookRule({
        clauseCategory: clauseCategory.trim().toUpperCase().replace(/\s+/g, "_"),
        preferredPosition,
        acceptableFallback,
        hardRedLine,
        fallbackTemplate,
        approvalRequired: approvalRequired || undefined,
        workflowType,
      });
      setSaved(true);
      setTimeout(() => {
        setOpen(false);
        setSaved(false);
        setClauseCategory(""); setPreferredPosition(""); setAcceptableFallback("");
        setHardRedLine(""); setFallbackTemplate(""); setApprovalRequired("");
        onSaved();
      }, 800);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground border border-dashed border-border hover:border-label-ink rounded-xl px-5 py-4 w-full transition-colors"
        onClick={() => setOpen(true)}
      >
        <Plus size={15} className="shrink-0" />
        Add clause position
      </button>
    );
  }

  return (
    <div className="card border-suggest-border overflow-hidden" style={{ background: "var(--surface-card)" }}>
      <div className="px-5 py-4 border-b border-suggest-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Plus size={14} className="text-info-ink" />
          <span className="text-sm font-semibold text-suggest">Add clause position</span>
        </div>
        <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
          <X size={15} />
        </button>
      </div>

      <div className="px-5 py-5 space-y-4">
        {/* Clause name + Generate */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Clause name</label>
          <div className="flex gap-2">
            <input
              type="text"
              className="input text-sm flex-1"
              placeholder="e.g. Limitation of Liability, Data Protection, Force Majeure…"
              value={clauseCategory}
              onChange={(e) => setClauseCategory(e.target.value)}
            />
            <button
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-suggest-border bg-suggest-tint text-foreground hover:bg-suggest-border transition-colors disabled:opacity-50 shrink-0"
              onClick={() => void handleGenerate()}
              disabled={generating || !clauseCategory.trim()}
            >
              {generating ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
              {generating ? "Generating…" : "Generate positions"}
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Enter the clause name then click Generate. {BRAND} suggests a starting position based on market standards.
          </p>
        </div>

        {/* Fields */}
        {[
          { label: "Preferred position",                 key: "preferredPosition",  val: preferredPosition,  set: setPreferredPosition },
          { label: "Acceptable fallback",                key: "acceptableFallback", val: acceptableFallback, set: setAcceptableFallback },
          { label: "Hard red line (non-negotiable)",     key: "hardRedLine",        val: hardRedLine,        set: setHardRedLine },
          { label: "Suggested fallback wording (optional)", key: "fallbackTemplate", val: fallbackTemplate,  set: setFallbackTemplate },
        ].map(({ label, key, val, set }) => (
          <div key={key} className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</label>
            <textarea
              className="input min-h-[72px] resize-y text-sm font-mono"
              value={val}
              onChange={(e) => set(e.target.value)}
              placeholder={`${label}…`}
            />
          </div>
        ))}

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Who approves exceptions?</label>
          <select
            className="input text-sm"
            value={approvalRequired}
            onChange={(e) => setApprovalRequired(e.target.value)}
          >
            {APPROVAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 pt-1 border-t border-suggest-border">
          {saved && <span className="text-xs text-severity-green flex items-center gap-1">✓ Clause added to playbook</span>}
          <div className="ml-auto flex gap-2">
            <button className="btn-ghost text-xs px-3 py-1.5" onClick={() => setOpen(false)}>Cancel</button>
            <button
              className="btn-primary text-xs px-4 py-1.5 flex items-center gap-1.5"
              onClick={() => void handleSave()}
              disabled={saving || !clauseCategory.trim()}
            >
              {saving ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}
              {saving ? "Saving…" : "Add to playbook"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Outcomes tab ──────────────────────────────────────────────────────────────

function OutcomesView({ outcomes }: { outcomes: ClauseOutcome[] }) {
  if (outcomes.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-muted-foreground">
        No feedback data yet. Accept, escalate or dismiss clauses on your review pages to track outcomes here.
      </div>
    );
  }

  const drifted = outcomes.filter((o) => o.accepted > 0 && o.redCount > 0);
  const clean   = outcomes.filter((o) => o.greenCount > 0 && o.accepted === 0 && o.redCount === 0);

  return (
    <div className="space-y-6">
      {/* Drift alert */}
      {drifted.length > 0 && (
        <div className="card border-severity-amber-surface bg-severity-amber-surface p-4 space-y-2">
          <div className="text-sm font-semibold text-severity-amber">Negotiation drift detected</div>
          <p className="text-xs text-severity-amber opacity-80">
            These clause types have been accepted even when {BRAND} flagged them as red. Your team may be drifting from the playbook position.
          </p>
          <div className="flex flex-wrap gap-2 mt-1">
            {drifted.map((o) => (
              <span key={o.clauseCategory} className="text-xs bg-severity-amber-surface border border-severity-amber-surface text-foreground px-2 py-0.5 rounded-full">
                {CLAUSE_LABELS[o.clauseCategory as ClauseCategory] ?? o.clauseCategory.replace(/_/g, " ")}
                {" "}({o.accepted}×)
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Per-clause table */}
      <div className="card overflow-hidden">
        <div className="card-header">
          <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 text-xs font-medium text-muted-foreground uppercase tracking-wide px-1">
            <span>Clause</span>
            <span className="text-center">Reviews</span>
            <span className="text-center text-severity-red">Red</span>
            <span className="text-center text-severity-green">Accepted</span>
            <span className="text-center text-accent-ink">Escalated</span>
          </div>
        </div>
        <div className="divide-y divide-card-border">
          {outcomes.map((o) => (
            <div
              key={o.clauseCategory}
              className={`grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 items-center px-5 py-3 text-sm
                ${o.accepted > 0 && o.redCount > 0 ? "bg-severity-amber-surface" : ""}`}
            >
              <span className="font-medium text-sm">
                {CLAUSE_LABELS[o.clauseCategory as ClauseCategory] ?? o.clauseCategory.replace(/_/g, " ")}
              </span>
              <span className="text-center text-muted-foreground text-xs w-12">{o.total}</span>
              <span className={`text-center text-xs w-12 ${o.redCount > 0 ? "text-severity-red font-semibold" : "text-muted-foreground"}`}>
                {o.redCount || "-"}
              </span>
              <span className={`text-center text-xs w-16 ${o.accepted > 0 ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                {o.accepted || "-"}
              </span>
              <span className={`text-center text-xs w-16 ${o.escalated > 0 ? "text-accent-ink font-medium" : "text-muted-foreground"}`}>
                {o.escalated || "-"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Clean streak */}
      {clean.length > 0 && (
        <div className="card border-severity-green-surface bg-severity-green-surface p-4">
          <div className="text-sm font-semibold text-severity-green mb-1">Playbook holding strong</div>
          <p className="text-xs text-severity-green opacity-80">
            {clean.length} clause type{clean.length > 1 ? "s" : ""} ({clean.map((o) => CLAUSE_LABELS[o.clauseCategory as ClauseCategory] ?? o.clauseCategory.replace(/_/g, " ")).join(", ")}) have been consistently green.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Drift suggestions tab ─────────────────────────────────────────────────────

function DriftSuggestionsView({
  suggestions,
  isLoading,
  onApply,
}: {
  suggestions: PlaybookDriftSuggestion[];
  isLoading: boolean;
  onApply: (ruleId: string, preferredPosition: string, hardRedLine: string) => void;
}) {
  const [applied, setApplied] = useState<Set<string>>(new Set());

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
        <Loader2 size={14} className="animate-spin" />
        Analysing your negotiation history…
      </div>
    );
  }

  if (suggestions.length === 0) {
    return (
      <div className="card p-10 text-center space-y-3">
        <TrendingUp size={28} className="text-muted-foreground mx-auto" />
        <div className="text-sm font-medium">No updates needed</div>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          Your playbook positions appear to match your actual negotiation outcomes. Keep reviewing contracts and {BRAND} will
          flag drift as it emerges.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card border-severity-amber-surface bg-severity-amber-surface p-4 flex gap-3">
        <AlertOctagon size={15} className="text-severity-amber shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-semibold text-severity-amber">Playbook drift detected</div>
          <p className="text-xs text-severity-amber/80 mt-0.5">
            {BRAND} has detected {suggestions.length} clause{suggestions.length !== 1 ? "s" : ""} where your team consistently accepts below the playbook red line.
            Review and apply the suggested updates below.
          </p>
        </div>
      </div>

      {suggestions.map((sug) => {
        const isApplied = applied.has(sug.clauseCategory);
        return (
          <div
            key={sug.clauseCategory}
            className={`card overflow-hidden ${isApplied ? "border-green-500/30" : ""}`}
          >
            <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">
                  {CLAUSE_LABELS[sug.clauseCategory as ClauseCategory] ?? sug.clauseCategory.replace(/_/g, " ")}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {sug.acceptedRed} of {sug.totalRed} RED clauses accepted · {sug.driftPct}% drift rate
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  sug.driftPct >= 75
                    ? "text-severity-red bg-red-500/10 border-red-500/30"
                    : "text-severity-amber bg-amber-500/10 border-amber-500/30"
                }`}>
                  {sug.driftPct}% drift
                </span>
              </div>
            </div>

            <div className="px-5 py-4 space-y-4">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">{BRAND}'s analysis</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{sug.reasoning}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-info-ink">Suggested preferred position</div>
                  <div className="text-xs bg-card border border-border rounded-lg px-3 py-2 font-mono leading-relaxed text-foreground/80">
                    {sug.updatedPreferredPosition}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-severity-red">Suggested red line</div>
                  <div className="text-xs bg-card border border-border rounded-lg px-3 py-2 font-mono leading-relaxed text-foreground/80">
                    {sug.updatedRedLine}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-severity-amber flex items-start gap-1.5">
                <AlertOctagon size={11} className="shrink-0 mt-0.5" />
                {sug.recommendation}
              </div>

              <div className="flex gap-2 pt-1 border-t border-border/50">
                {isApplied ? (
                  <div className="flex items-center gap-1.5 text-xs text-severity-green">
                    <CheckCircle size={12} />
                    Applied - open the clause below to review and save.
                  </div>
                ) : (
                  <>
                    {sug.ruleId && (
                      <button
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-accent-ink hover:bg-accent-soft text-white transition-colors"
                        onClick={() => {
                          onApply(sug.ruleId!, sug.updatedPreferredPosition, sug.updatedRedLine);
                          setApplied((prev) => { const n = new Set(Array.from(prev)); n.add(sug.clauseCategory); return n; });
                        }}
                      >
                        <Sparkles size={11} />
                        Apply suggestion
                      </button>
                    )}
                    <button className="text-xs px-3 py-1.5 text-muted-foreground hover:text-foreground transition-colors">
                      Dismiss
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

// ── Pending Rules view ────────────────────────────────────────────────────────

function PendingRulesView() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["company-rules"],
    queryFn: getCompanyRules,
    staleTime: 2 * 60 * 1000,
  });

  const pendingRules = data?.PENDING ?? [];
  const activeRules = data?.ACTIVE ?? [];

  const approveMut = useMutation({
    mutationFn: (id: string) => approveCompanyRule(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["company-rules"] }),
  });
  const rejectMut = useMutation({
    mutationFn: (id: string) => rejectCompanyRule(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["company-rules"] }),
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  function startEdit(rule: CompanyRule) {
    setEditingId(rule.id);
    setEditText(rule.editedRuleText || rule.ruleText);
  }

  async function saveEdit(ruleId: string) {
    await updateCompanyRuleText(ruleId, editText);
    setEditingId(null);
    void queryClient.invalidateQueries({ queryKey: ["company-rules"] });
  }

  async function approveWithEdit(ruleId: string) {
    if (editingId === ruleId) {
      await updateCompanyRuleText(ruleId, editText);
    }
    approveMut.mutate(ruleId);
    setEditingId(null);
  }

  if (isLoading) {
    return <div className="text-sm text-muted-foreground py-8 text-center">Loading rules…</div>;
  }

  return (
    <div className="space-y-6">
      {/* Pending */}
      {pendingRules.length === 0 && activeRules.length === 0 ? (
        <div className="card p-8 text-center space-y-2">
          <Shield size={24} className="mx-auto text-muted-foreground" />
          <div className="text-sm font-medium text-muted-foreground">No pending rules</div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            As {BRAND} detects patterns in your overrides and negotiated outcomes, it will suggest rules here for GC approval.
          </p>
        </div>
      ) : (
        <>
          {pendingRules.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle size={13} className="text-severity-amber" />
                <span className="text-sm font-semibold">{pendingRules.length} pending rule{pendingRules.length !== 1 ? "s" : ""} - awaiting GC approval</span>
              </div>
              {pendingRules.map((rule) => (
                <div key={rule.id} className="card overflow-hidden border-l-4 border-l-severity-amber-surface">
                  <div className="px-5 py-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-severity-amber uppercase tracking-wide">
                          {CLAUSE_LABELS[rule.clauseCategory as ClauseCategory] ?? rule.clauseCategory.replace(/_/g, " ")}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {rule.generatedFrom === "OUTCOME_PATTERN"
                            ? `${rule.evidenceCount} contract${rule.evidenceCount !== 1 ? "s" : ""} accepted below fallback`
                            : `Same override ${rule.evidenceCount} time${rule.evidenceCount !== 1 ? "s" : ""}`}
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded border border-severity-amber-surface bg-severity-amber-surface text-foreground shrink-0">
                        {rule.generatedFrom === "OUTCOME_PATTERN" ? "Outcome pattern" : "Override pattern"}
                      </span>
                    </div>

                    {/* Rule text (editable) */}
                    {editingId === rule.id ? (
                      <textarea
                        className="w-full rounded-lg border border-accent-ink bg-surface-card px-3 py-2.5 text-sm text-foreground focus:outline-none min-h-[80px] resize-y"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                      />
                    ) : (
                      <div
                        className="text-sm text-foreground leading-relaxed px-3 py-2.5 rounded-lg border border-line bg-surface-card cursor-pointer hover:border-accent-ink transition-colors"
                        onClick={() => startEdit(rule)}
                        title="Click to edit"
                      >
                        {rule.editedRuleText || rule.ruleText}
                      </div>
                    )}

                    {/* Risk assessment */}
                    {rule.riskAssessment && (
                      <div className="text-xs text-muted-foreground italic border-l-2 border-severity-amber-surface pl-3">
                        {rule.riskAssessment}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {editingId === rule.id ? (
                        <>
                          <button
                            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-severity-green-surface border border-severity-green-surface text-foreground hover:bg-severity-green-surface transition-colors"
                            onClick={() => void approveWithEdit(rule.id)}
                            disabled={approveMut.isPending}
                          >
                            <CheckCircle size={11} /> Approve with edits
                          </button>
                          <button
                            className="text-xs px-3 py-1.5 rounded-md border border-line text-muted-foreground hover:border-label-ink transition-colors"
                            onClick={() => void saveEdit(rule.id)}
                          >
                            Save only
                          </button>
                          <button
                            className="text-xs px-2 py-1.5 text-muted-foreground hover:text-foreground"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-severity-green-surface border border-severity-green-surface text-severity-green hover:bg-severity-green-surface transition-colors disabled:opacity-50"
                            onClick={() => approveMut.mutate(rule.id)}
                            disabled={approveMut.isPending}
                          >
                            <CheckCircle size={11} /> Approve
                          </button>
                          <button
                            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-line text-muted-foreground hover:border-accent-ink hover:text-accent-ink transition-colors"
                            onClick={() => startEdit(rule)}
                          >
                            Edit & approve
                          </button>
                          <button
                            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-severity-red-surface text-severity-red hover:bg-severity-red-surface transition-colors disabled:opacity-50"
                            onClick={() => rejectMut.mutate(rule.id)}
                            disabled={rejectMut.isPending}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active rules */}
          {activeRules.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Shield size={13} className="text-severity-green" />
                <span className="text-sm font-semibold text-severity-green">{activeRules.length} active rule{activeRules.length !== 1 ? "s" : ""}</span>
              </div>
              {activeRules.map((rule) => (
                <div key={rule.id} className="card px-4 py-3 border-l-4 border-l-severity-green-surface">
                  <div className="flex items-start gap-3">
                    <CheckCircle size={13} className="text-severity-green shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-severity-green">
                        {CLAUSE_LABELS[rule.clauseCategory as ClauseCategory] ?? rule.clauseCategory.replace(/_/g, " ")}
                      </div>
                      <p className="text-xs text-foreground/70 mt-0.5">{rule.editedRuleText || rule.ruleText}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Extended outcomes view ────────────────────────────────────────────────────

function ExtendedOutcomesView({ outcomes, extendedOutcomes, reviewsAnalysed }: { outcomes: ClauseOutcome[]; extendedOutcomes: ExtendedClauseOutcome[]; reviewsAnalysed: number }) {
  const extMap = new Map(extendedOutcomes.map((o) => [o.clauseCategory, o]));

  // Nothing is shown until real reviews exist. The count is stated so the gap
  // reads as a stage in the process rather than a broken screen.
  if (outcomes.length === 0 && extendedOutcomes.length === 0) {
    return (
      <div className="card p-14 text-center space-y-5">
        <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center mx-auto">
          <TrendingUp size={24} className="text-muted-foreground" />
        </div>
        <div className="space-y-2">
          <div className="font-semibold">No outcomes recorded yet</div>
          <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            {reviewsAnalysed === 0
              ? "Outcomes appear as reviews accumulate. Nothing has been reviewed yet."
              : `Outcomes appear as reviews accumulate. ${reviewsAnalysed} contract${reviewsAnalysed !== 1 ? "s have" : " has"} been reviewed so far.`}
          </p>
          <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            Accept, escalate or dismiss clauses on a review page and this table will show how each playbook
            position actually performs.
          </p>
        </div>
        <div className="flex items-center justify-center pt-1">
          <Link to="/app/legal/library" className="btn-primary gap-2">
            Review a contract
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  const merged = outcomes.length > 0 ? outcomes : extendedOutcomes.map((o) => ({
    clauseCategory: o.clauseCategory,
    total: o.total,
    accepted: o.accepted,
    escalated: o.escalated,
    dismissed: 0,
    redCount: o.redCount,
    amberCount: 0,
    greenCount: 0,
  }));

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-line text-left text-muted-foreground">
              <th className="pb-2 pr-4 font-medium">Clause</th>
              <th className="pb-2 px-3 font-medium text-center">Reviews</th>
              <th className="pb-2 px-3 font-medium text-center">Red</th>
              <th className="pb-2 px-3 font-medium text-center">Accepted</th>
              <th className="pb-2 px-3 font-medium text-center">Avg signed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/50">
            {merged.map((o) => {
              const ext = extMap.get(o.clauseCategory);
              const avgSigned = ext?.avgSignedOutcome ?? "UNKNOWN";
              const belowFallbackRate = ext?.belowFallbackRate ?? 0;

              const avgColor =
                avgSigned === "BELOW_FALLBACK" ? "text-severity-red" :
                avgSigned === "FALLBACK" ? "text-severity-amber" :
                avgSigned === "PREFERRED" ? "text-severity-green" :
                "text-muted-foreground";

              return (
                <tr key={o.clauseCategory}>
                  <td className="py-2.5 pr-4 font-medium">
                    {CLAUSE_LABELS[o.clauseCategory as ClauseCategory] ?? o.clauseCategory.replace(/_/g, " ")}
                  </td>
                  <td className="py-2.5 px-3 text-center text-muted-foreground">{o.total}</td>
                  <td className="py-2.5 px-3 text-center">
                    {o.redCount > 0 ? <span className="text-severity-red">{o.redCount}</span> : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {o.accepted > 0 ? <span className="text-severity-amber">{o.accepted}</span> : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {avgSigned !== "UNKNOWN" ? (
                      <div className="flex flex-col items-center gap-0.5">
                        <span className={`font-medium ${avgColor}`}>{avgSigned.replace(/_/g, " ")}</span>
                        {belowFallbackRate > 0 && (
                          <span className="text-[10px] text-severity-red/60">{belowFallbackRate}% below fallback</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Playbook() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"playbook" | "outcomes" | "updates" | "rules">("playbook");
  const [quickAddCategory, setQuickAddCategory] = useState<string | undefined>(undefined);

  const { data: rulesData, isLoading } = useQuery({
    queryKey: ["playbook-rules"],
    queryFn: getPlaybookRules,
  });
  const rules = rulesData?.rules ?? [];
  const playbookVersion = rulesData?.playbookVersion ?? 1;

  const { data: patternsData } = useQuery({
    queryKey: ["feedback-patterns"],
    queryFn: getFeedbackPatterns,
    staleTime: 5 * 60 * 1000,
  });

  const { data: driftData, isLoading: driftLoading } = useQuery({
    queryKey: ["playbook-drift-suggestions"],
    queryFn: getPlaybookDriftSuggestions,
    staleTime: 10 * 60 * 1000,
    enabled: tab === "updates",
  });

  const { data: companyRulesData } = useQuery({
    queryKey: ["company-rules"],
    queryFn: getCompanyRules,
    staleTime: 2 * 60 * 1000,
    enabled: tab === "rules",
  });

  const { data: extendedOutcomes } = useQuery({
    queryKey: ["clause-outcomes-extended"],
    queryFn: getClauseOutcomesExtended,
    staleTime: 5 * 60 * 1000,
    enabled: tab === "outcomes",
  });

  const pendingRulesCount = companyRulesData?.PENDING?.length ?? 0;

  // Get company for workflowType (for suggestion context)
  const { data: company } = useQuery({
    queryKey: ["company"],
    queryFn: getCompany,
    retry: false,
  });
  const workflowType = (company as { workflowType?: string } | undefined)?.workflowType;

  // CHANGE 2, Counterparty intelligence
  const { data: counterpartyData } = useQuery({
    queryKey: ["counterparty-intelligence"],
    queryFn: getCounterpartyIntelligence,
    staleTime: 5 * 60 * 1000,
  });

  const { flags } = useFeatureFlags();

  // L3 synthesis: the distilled "what your data actually says" knowledge.
  const { data: synthesisData } = useQuery({
    queryKey: ["synthesis"],
    queryFn: () => getSynthesis(),
    staleTime: 5 * 60 * 1000,
  });
  const synthGen = useMutation({
    mutationFn: generateSynthesis,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["synthesis"] }),
  });

  // CHANGE 5, Briefing state
  const [showBriefing, setShowBriefing] = useState(false);
  const [briefingText, setBriefingText] = useState("");
  const [briefingLoading, setBriefingLoading] = useState(false);

  // Outcomes come from real reviews only. Where there are none, the outcome
  // column stays empty rather than falling back to invented counts.
  const rawOutcomes = patternsData?.clauseOutcomes ?? [];
  const outcomeMap = new Map<string, ClauseOutcome>(
    rawOutcomes.map((o) => [o.clauseCategory, o])
  );

  // Apply a drift suggestion to a playbook rule in the local state
  const applyDriftSuggestion = async (ruleId: string, preferredPosition: string, hardRedLine: string) => {
    await updatePlaybookRule(ruleId, { preferredPosition, hardRedLine });
    void queryClient.invalidateQueries({ queryKey: ["playbook-rules"] });
  };

  return (
    <AppLayout>
      <div className="px-6 py-8 max-w-4xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="t-page-title">Playbook</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Your legal positions for each clause type and how they compare to your actual negotiation outcomes.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 mt-1">
            {!isLoading && (
              <span className="text-[11px] text-muted-foreground border border-border rounded-full px-2.5 py-1">
                v{playbookVersion}
              </span>
            )}
            {flags.newHireBriefing ? (
              <button
                className="btn-secondary flex items-center gap-1.5 text-sm"
                onClick={() => {
                  setBriefingLoading(true);
                  generateBriefing()
                    .then((result) => {
                      setBriefingText(result.briefing);
                      setShowBriefing(true);
                    })
                    .catch(() => {})
                    .finally(() => setBriefingLoading(false));
                }}
                disabled={briefingLoading}
              >
                {briefingLoading ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                {briefingLoading ? "Generating…" : "Generate new hire briefing"}
              </button>
            ) : (
              <button
                className="btn-secondary flex items-center gap-1.5 text-sm opacity-60 cursor-default"
                onClick={() => {}}
                title="Upgrade to Team to unlock new hire briefing"
              >
                <FileText size={13} />
                New hire briefing
                <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded ml-1">Team</span>
              </button>
            )}
          </div>
        </div>

        {/* L3 synthesis: what the company's own data actually says */}
        <div className="card border-info-edge-soft/40 bg-surface-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Brain size={15} className="text-accent-ink" />
              <span className="text-sm font-semibold text-foreground">What your data actually says</span>
            </div>
            <button
              onClick={() => synthGen.mutate()}
              disabled={synthGen.isPending}
              className="shrink-0 inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-border hover:border-line-strong text-muted-foreground transition-colors disabled:opacity-50"
            >
              {synthGen.isPending ? <Loader2 size={12} className="animate-spin" /> : <Brain size={12} />}
              {synthGen.isPending ? "Synthesising…" : "Regenerate"}
            </button>
          </div>
          {synthesisData?.companyKnowledge?.content ? (
            <p className="text-sm text-foreground/85 leading-relaxed">{synthesisData.companyKnowledge.content}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {BRAND} distils your captured decisions and outcomes into a plain-English view of how your company
              actually negotiates. Regenerate once you have a few reviewed contracts.
            </p>
          )}
          {synthesisData?.regulatory?.content && (
            <div className="pt-2 border-t border-border/50">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Applicable frameworks</div>
              <p className="text-xs text-foreground/70 leading-relaxed whitespace-pre-wrap">{synthesisData.regulatory.content}</p>
            </div>
          )}
        </div>

        {/* CHANGE 4, Playbook health score (Team+) */}
        {!flags.playbookHealthScore && (
          <UpgradePrompt feature="Playbook Health Score" requiredTier="team" />
        )}
        {flags.playbookHealthScore && (() => {
          const clauseOutcomesForHealth = patternsData?.clauseOutcomes ?? [];
          const withData = clauseOutcomesForHealth.filter((o) => o.total >= 1);
          const healthyCount = withData.filter((o) => o.greenCount / o.total >= 0.5).length;
          const totalWithData = withData.length;
          const driftingCount = totalWithData - healthyCount;
          const healthPct = totalWithData > 0 ? Math.round(healthyCount / totalWithData * 100) : null;
          return (
            <div className="card p-4 flex items-center gap-6">
              {healthPct !== null ? (
                <>
                  <div>
                    <div className={`text-2xl font-bold ${healthPct >= 70 ? "text-severity-green" : healthPct >= 40 ? "text-severity-amber" : "text-severity-red"}`}>{healthPct}%</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Playbook Health</div>
                  </div>
                  <div className="text-sm">
                    <p>{healthyCount} of {totalWithData} clause categories tracking to your preferred positions.</p>
                    {driftingCount > 0 && <p className="text-xs text-muted-foreground mt-0.5">{driftingCount} categor{driftingCount === 1 ? "y" : "ies"} showing drift below preferred.</p>}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Playbook health will appear after your first contracts are reviewed and outcomes are logged.</p>
              )}
            </div>
          );
        })()}

        {/* Tabs, drift visualisation gated below in RuleCard via flags prop */}
        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
          <button
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors
              ${tab === "playbook" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => setTab("playbook")}
          >
            <BookOpen size={14} />
            My Positions
          </button>
          <button
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors
              ${tab === "outcomes" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => setTab("outcomes")}
          >
            <BarChart2 size={14} />
            Outcomes
            {(patternsData?.clauseOutcomes ?? []).length > 0 && (
              <span className="ml-1 text-[10px] bg-primary text-white rounded-full px-1.5 py-0.5">
                {(patternsData?.clauseOutcomes ?? []).length}
              </span>
            )}
          </button>
          <button
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors
              ${tab === "updates" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => setTab("updates")}
          >
            <Sparkles size={14} />
            Suggested Updates
          </button>
          <button
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors
              ${tab === "rules" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => setTab("rules")}
          >
            <Shield size={14} />
            Pending Rules
            {pendingRulesCount > 0 && (
              <span className="ml-1 text-[10px] bg-severity-amber-surface text-foreground rounded-full px-1.5 py-0.5">
                {pendingRulesCount}
              </span>
            )}
          </button>
        </div>

        {tab === "playbook" ? (
          isLoading ? (
            <div className="text-sm text-muted-foreground py-8 text-center">Loading playbook…</div>
          ) : rules.length === 0 ? (
            <div className="space-y-8">
              <div className="text-center py-10 space-y-4">
                <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center mx-auto">
                  <BookOpen size={22} className="text-muted-foreground" />
                </div>
                <div className="space-y-2">
                  <div className="text-base font-semibold">Your playbook is empty.</div>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Add your first clause position to start reviewing contracts against your own standards rather than generic market defaults.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {[
                    { cat: "LIABILITY_CAP", label: "Limitation of Liability" },
                    { cat: "DATA_PRIVACY",  label: "Data and Privacy" },
                    { cat: "GOVERNING_LAW", label: "Governing Law" },
                  ].map(({ cat, label }) => (
                    <button
                      key={cat}
                      className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg border border-primary/30 text-primary hover:bg-primary/10 transition-colors"
                      onClick={() => setQuickAddCategory(cat)}
                    >
                      <Plus size={13} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <AddClausePanel
                workflowType={workflowType}
                onSaved={() => { setQuickAddCategory(undefined); void queryClient.invalidateQueries({ queryKey: ["playbook-rules"] }); }}
                startOpen={quickAddCategory}
              />
            </div>
          ) : (
            <div className="space-y-3">
              {/* Key positions callout - 3 most critical clauses for commercial contracts */}
              {rules.some((r) => KEY_CLAUSE_CATEGORIES.includes(r.clauseCategory as typeof KEY_CLAUSE_CATEGORIES[number])) && (
                <div className="rounded-xl border border-info-tint p-4 space-y-3" style={{ background: "var(--surface-card)" }}>
                  <div className="flex items-center gap-2">
                    <Star size={13} className="text-accent-ink" />
                    <span className="text-xs font-semibold text-accent-ink">Key positions</span>
                    <span className="text-xs text-muted-foreground ml-1">- the 3 clauses that matter most in commercial contracts</span>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    {rules
                      .filter((r) => KEY_CLAUSE_CATEGORIES.includes(r.clauseCategory as typeof KEY_CLAUSE_CATEGORIES[number]))
                      .map((rule) => (
                        <div key={rule.id} className="rounded-lg border border-info-tint bg-surface-card px-3 py-3 space-y-2">
                          <div className="text-xs font-semibold text-foreground">
                            {CLAUSE_LABELS[rule.clauseCategory as ClauseCategory] ?? rule.clauseCategory.replace(/_/g, " ")}
                          </div>
                          {rule.preferredPosition ? (
                            <p className="text-[11px] text-foreground/70 leading-relaxed line-clamp-3 font-mono">
                              {rule.preferredPosition}
                            </p>
                          ) : (
                            <p className="text-[11px] text-muted-foreground italic">No position set - click to configure</p>
                          )}
                          {rule.hardRedLine && (
                            <div className="flex items-center gap-1 text-[10px] text-foreground/80">
                              <div className="w-1 h-1 rounded-full bg-severity-red shrink-0" />
                              Red line set
                            </div>
                          )}
                          {rule.approvalRequired && (
                            <div className="text-[10px] text-muted-foreground">
                              Escalates to {rule.approvalRequired}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Open any clause below to review or update your full position, fallback language, and approval routing.
                  </p>
                </div>
              )}

              {/* Section 3c, Counterparty negotiation profiles (from captured email threads) */}
              {counterpartyData?.profiles && Object.keys(counterpartyData.profiles).length > 0 && (
                <div className="rounded-lg border border-card-border bg-card p-5 space-y-3">
                  <div>
                    <div className="t-section-label">Counterparty negotiation profiles</div>
                    <p className="text-[11px] text-muted-foreground mt-1">Built automatically from negotiation threads emailed to {BRAND}.</p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {Object.values(counterpartyData.profiles)
                      .sort((a, b) => b.totalMoves - a.totalMoves)
                      .map((p) => (
                        <div key={p.counterparty} className="rounded-md border border-card-border/60 bg-background/40 p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Link to={`/app/legal/vendor/${encodeURIComponent(p.counterparty)}`} className="text-xs font-semibold text-foreground truncate hover:text-accent-ink hover:underline transition-colors">{p.counterparty}</Link>
                            <div className="text-[10px] text-muted-foreground shrink-0">{p.contracts} contract(s) · {p.totalMoves} move(s)</div>
                          </div>
                          <ul className="space-y-0.5">
                            {p.summaryLines.map((line, i) => (
                              <li key={i} className="text-[11px] text-muted-foreground leading-snug">• {line}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Full clause list */}
              {rules.map((rule) => (
                <RuleCard
                  key={rule.id}
                  rule={rule}
                  outcome={outcomeMap.get(rule.clauseCategory)}
                  counterpartyEntries={counterpartyData?.intelligence[rule.clauseCategory]}
                  cpIntelEnabled={flags.counterpartyIntelligence}
                />
              ))}
              <AddClausePanel
                workflowType={workflowType}
                onSaved={() => void queryClient.invalidateQueries({ queryKey: ["playbook-rules"] })}
              />

            </div>
          )
        ) : tab === "outcomes" ? (
          <ExtendedOutcomesView
            outcomes={patternsData?.clauseOutcomes ?? []}
            extendedOutcomes={extendedOutcomes ?? []}
            reviewsAnalysed={patternsData?.reviewsAnalysed ?? 0}
          />
        ) : tab === "rules" ? (
          <PendingRulesView />
        ) : (
          <DriftSuggestionsView
            suggestions={driftData?.suggestions ?? []}
            isLoading={driftLoading}
            onApply={(ruleId, pos, rl) => void applyDriftSuggestion(ruleId, pos, rl)}
          />
        )}
      </div>
      {/* CHANGE 5, Briefing modal */}
      {showBriefing && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowBriefing(false)}>
          <div className="bg-surface-card border border-line rounded-xl max-w-2xl w-full max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <span className="font-semibold">New Hire Legal Briefing</span>
              <div className="flex items-center gap-2">
                <button onClick={() => { void navigator.clipboard.writeText(briefingText); }} className="btn-secondary text-xs px-3 py-1.5">Copy</button>
                <button onClick={() => setShowBriefing(false)} className="text-muted-foreground hover:text-foreground">×</button>
              </div>
            </div>
            <div className="overflow-y-auto px-5 py-4">
              <pre className="text-sm text-foreground/90 whitespace-pre-wrap font-sans leading-relaxed">{briefingText}</pre>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
