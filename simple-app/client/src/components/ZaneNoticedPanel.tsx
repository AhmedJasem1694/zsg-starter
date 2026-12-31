import { useQuery } from "@tanstack/react-query";
import { Lightbulb, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { getFeedbackPatterns } from "../lib/api";
import type { ZanePattern } from "../lib/api";
import { BRAND } from "@/lib/brandCopy";

function PatternIcon({ severity }: { severity: ZanePattern["severity"] }) {
  if (severity === "good")  return <CheckCircle  size={13} className="text-severity-green shrink-0 mt-0.5" />;
  if (severity === "warn")  return <AlertTriangle size={13} className="text-severity-amber shrink-0 mt-0.5" />;
  return                           <Info          size={13} className="text-accent-ink shrink-0 mt-0.5" />;
}

export default function ZaneNoticedPanel() {
  const { data, isLoading } = useQuery({
    queryKey: ["feedback-patterns"],
    queryFn: getFeedbackPatterns,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) return null;
  const patterns = data?.patterns ?? [];
  if (patterns.length === 0) return null;

  return (
    <div className="card">
      <div className="card-body space-y-3">
        <div className="flex items-center gap-2">
          <Lightbulb size={14} className="text-primary" />
          <span className="text-sm font-semibold">Patterns detected</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {BRAND} has identified recurring risk patterns across recent reviews.
        </p>
        <div className="space-y-2.5">
          {patterns.map((p, i) => (
            <div key={i} className="flex items-start gap-2">
              <PatternIcon severity={p.severity} />
              <p className="text-xs text-foreground/80 leading-relaxed">{p.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
