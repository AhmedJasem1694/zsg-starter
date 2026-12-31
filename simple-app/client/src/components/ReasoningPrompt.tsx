import { useState } from "react";
import { Brain, CheckCircle } from "lucide-react";
import { saveDecisionReasoning } from "../lib/api";
import { REASONING_QUICK_REASONS, type SignificanceResult } from "../lib/types";
import { BRAND } from "@/lib/brandCopy";

// ─── Reasoning capture prompt (Section 2) ────────────────────────────────────
// Shown inline only when the decision the lawyer just made was flagged
// significant. It states what is specifically unusual and asks why, with quick
// reasons plus free text. It never blocks: the decision is already captured, and
// skipping simply leaves it without a reason. Shared by the corporate review
// (ReviewDetail) and the founder review so both personas behave identically.
export default function ReasoningPrompt({
  significance,
  decisionEventId,
  onClose,
}: {
  significance: SignificanceResult;
  decisionEventId: string;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<string>("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await saveDecisionReasoning(decisionEventId, { category, text: text.trim() });
      setSaved(true);
      setTimeout(onClose, 900);
    } catch {
      onClose(); // non-blocking: closing is fine even if the note did not persist
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-info-edge bg-info-wash p-4 space-y-3">
      <div className="flex items-start gap-2">
        <Brain size={15} className="text-accent-ink mt-0.5 shrink-0" />
        <div className="space-y-1 flex-1 min-w-0">
          <div className="text-sm font-semibold text-title-ink leading-snug">{significance.headline}</div>
          {significance.description && (
            <div className="text-xs text-label-ink leading-relaxed">{significance.description}</div>
          )}
          <div className="text-xs text-body-ink-soft pt-0.5">
            What is the reason? This helps {BRAND} apply the right judgment next time.
          </div>
        </div>
        <button onClick={onClose} aria-label="Dismiss" className="text-muted-ink hover:text-label-ink transition-colors text-xs shrink-0">
          Skip
        </button>
      </div>

      {saved ? (
        <div className="text-xs text-severity-green flex items-center gap-1.5">
          <CheckCircle size={13} /> Saved. {BRAND} will remember this.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {REASONING_QUICK_REASONS.map((r) => (
              <button
                key={r}
                onClick={() => setCategory(category === r ? "" : r)}
                className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${
                  category === r
                    ? "bg-accent-ink text-white border-accent-ink"
                    : "border-line bg-white text-body-ink-soft hover:border-line-strongest"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <textarea
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-title-ink placeholder:text-muted-ink focus:outline-none focus:border-accent-ink min-h-[60px] resize-y"
            placeholder="Add any detail (optional)…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <button
              onClick={() => void save()}
              disabled={saving || (!category && !text.trim())}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-accent-ink hover:bg-accent-ink-hover text-white font-medium transition-colors disabled:opacity-40"
            >
              {saving ? "Saving…" : <><CheckCircle size={12} /> Save reason</>}
            </button>
            <button onClick={onClose} className="text-xs text-muted-ink hover:text-label-ink transition-colors">
              Not now
            </button>
          </div>
        </>
      )}
    </div>
  );
}
