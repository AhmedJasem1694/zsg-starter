import React from "react";
import { AlertTriangle } from "lucide-react";
import { SUPPORT_EMAIL } from "@/lib/brandCopy";

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    this.setState({ error, errorInfo: info });
    console.error("[ErrorBoundary] Unhandled error:", error, info.componentStack);
  }

  handleGoBack() {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = "/app/legal/dashboard";
    }
  }

  render() {
    if (this.state.hasError) {
      const isDev = import.meta.env.DEV;
      return (
        <div className="min-h-screen bg-background flex items-center justify-center px-4">
          <div className="max-w-lg w-full rounded-xl border border-risk-red-border bg-risk-red-surface px-8 py-10 text-center space-y-4">
            <AlertTriangle size={32} className="text-risk-red-fg mx-auto" />
            <div className="space-y-2">
              <div className="text-base font-semibold text-risk-red-fg">Something went wrong</div>
              <p className="text-xs text-risk-red-fg/70 leading-relaxed">
                An unexpected error occurred. Please refresh the page and try again.
                If this keeps happening, contact{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </div>

            {/* Dev-only error details: shows exact crash on screen */}
            {isDev && this.state.error && (
              <details className="text-left mt-2">
                <summary className="text-xs text-risk-red-fg/60 cursor-pointer hover:text-risk-red-fg/80">
                  Error details (dev only)
                </summary>
                <div className="mt-2 space-y-2">
                  <pre className="text-[10px] text-risk-red-fg/80 bg-risk-red-surface-hover rounded p-3 overflow-auto max-h-40 whitespace-pre-wrap text-left">
                    {this.state.error.toString()}
                  </pre>
                  {this.state.errorInfo && (
                    <pre className="text-[10px] text-risk-red-fg/60 bg-risk-red-surface-hover rounded p-3 overflow-auto max-h-48 whitespace-pre-wrap text-left">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  )}
                </div>
              </details>
            )}

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => this.handleGoBack()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-risk-red-border bg-transparent text-risk-red-fg text-sm font-semibold hover:bg-risk-red-border/30 transition-colors"
              >
                Go back
              </button>
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-risk-red-border text-risk-red-fg text-sm font-semibold hover:bg-risk-red-border-hover transition-colors"
              >
                Refresh page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
