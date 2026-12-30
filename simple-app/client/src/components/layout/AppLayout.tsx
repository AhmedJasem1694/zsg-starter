import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
// Dispatches by brand; resolves to ZaneLogo untouched for the legal brand.
import { Wordmark } from "../wordmark";
import {
  LayoutDashboard, BookOpen, Settings, LogOut, Menu,
  PieChart, CalendarClock, LayoutGrid, Activity, ClipboardList, Library, Users,
  AlertTriangle, Archive, Brain, ChevronDown, FolderOpen, Sparkles, Building2, CheckSquare,
} from "lucide-react";
import { useAuth, useLogout } from "../../hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { getCompany } from "../../lib/api";
import type { Persona } from "../../lib/types";
import { useFeatureFlags } from "../../contexts/FeatureFlagsContext";
import { usePackage } from "../../lib/usePackage";
import type { PackageFeatures } from "../../../../shared/brand";
import { BRAND } from "@/lib/brandCopy";

// ── Nav model ─────────────────────────────────────────────────────────────────

type NavItem = {
  to: string;
  icon: typeof LayoutDashboard;
  label: string;
  /**
   * The package feature this destination belongs to. Absent means every
   * package gets it, which is most of them: a package decides which parts of
   * the product a company bought, not which parts exist.
   */
  requires?: keyof PackageFeatures;
};
type NavGroup = { label: string; icon: typeof LayoutDashboard; items: NavItem[] };

/**
 * Legal nav, grouped into a few calm top-level sections with expandable
 * sub-menus so nothing needs to scroll. Every destination is preserved.
 *
 * Exported, with FOUNDER_ITEMS and forPackage, so that what a package hides
 * can be asserted on the real nav rather than on a copy of it. A test against
 * a fixture of this array would keep passing after someone added a fourth
 * group and forgot to mark it, which is the regression worth catching.
 */
export const LEGAL_GROUPS: NavGroup[] = [
  {
    label: "Contracts", icon: FolderOpen, items: [
      { to: "/app/legal/dashboard",     icon: LayoutDashboard, label: "Dashboard" },
      { to: "/app/legal/library",       icon: Library,         label: "Library" },
      { to: "/app/legal/bulk-review",   icon: LayoutGrid,      label: "Bulk Review", requires: "bulkReview" },
      { to: "/app/legal/legacy-review", icon: Archive,         label: "Legacy Review" },
    ],
  },
  {
    label: "Intelligence", icon: Sparkles, items: [
      { to: "/app/legal/playbook",  icon: BookOpen,      label: "Playbook", requires: "playbookEditing" },
      { to: "/app/legal/portfolio", icon: PieChart,      label: "Portfolio Risk", requires: "executive" },
      { to: "/app/legal/patterns",  icon: Activity,      label: "Negotiation Intelligence" },
      { to: "/app/legal/timings",   icon: CalendarClock, label: "Timings and Obligations" },
    ],
  },
  {
    label: "Workspace", icon: Building2, items: [
      { to: "/app/legal/approvals",   icon: CheckSquare,   label: "Approvals" },
      { to: "/app/legal/team",        icon: Users,         label: "Team" },
      { to: "/app/legal/briefing",    icon: Brain,         label: "Joiner Briefing" },
      { to: "/app/legal/audit",       icon: ClipboardList, label: "Audit Trail" },
    ],
  },
];

// Founder nav is already short, so it stays a flat, calm list.
export const FOUNDER_ITEMS: NavItem[] = [
  { to: "/app/founder/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/app/legal/playbook",    icon: BookOpen,        label: "Playbook", requires: "playbookEditing" },
  { to: "/app/legal/portfolio",   icon: PieChart,        label: "Portfolio Risk", requires: "executive" },
  { to: "/app/legal/timings",     icon: CalendarClock,   label: "Renewals" },
  { to: "/app/legal/bulk-review", icon: LayoutGrid,      label: "Bulk Review", requires: "bulkReview" },
];

/**
 * Drops the destinations this package does not include.
 *
 * A group that empties out is dropped with its items, rather than being left
 * as a heading that expands to nothing.
 */
export const forPackage = (features: PackageFeatures) => ({
  items: (items: NavItem[]) => items.filter((it) => !it.requires || features[it.requires]),
  groups: (groups: NavGroup[]) =>
    groups
      .map((g) => ({ ...g, items: g.items.filter((it) => !it.requires || features[it.requires]) }))
      .filter((g) => g.items.length > 0),
});

const isPathActive = (pathname: string, to: string) =>
  pathname === to || pathname.startsWith(to + "/");
const groupHasActive = (pathname: string, g: NavGroup) =>
  g.items.some((it) => isPathActive(pathname, it.to));

// ── Trial countdown banner ────────────────────────────────────────────────────

function TrialBanner() {
  const { tier, trialDaysRemaining } = useFeatureFlags();
  if (tier !== "trial" || trialDaysRemaining === null) return null;
  if (trialDaysRemaining > 14) return null; // shouldn't happen but guard

  const urgent = trialDaysRemaining <= 3;
  return (
    <div className={`flex items-center justify-between gap-4 px-6 py-2.5 text-xs ${
      urgent ? "bg-severity-red-surface border-b border-severity-red-border" : "bg-severity-amber-surface border-b border-severity-amber-border"
    }`}>
      <div className="flex items-center gap-2">
        <AlertTriangle size={12} className={urgent ? "text-white" : "text-white"} />
        <span className="text-white">
          {trialDaysRemaining === 0
            ? "Your trial has ended. Upgrade to keep full access."
            : `Trial: ${trialDaysRemaining} day${trialDaysRemaining === 1 ? "" : "s"} remaining. Upgrade to keep full access.`}
        </span>
      </div>
      <a
        href="/#pricing"
        className="shrink-0 px-3 py-1 rounded-md bg-primary text-white font-semibold hover:opacity-90 transition-opacity"
      >
        Upgrade
      </a>
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const logout = useLogout();
  const { data: company } = useQuery({ queryKey: ["company"], queryFn: getCompany, retry: false });

  const persona: Persona = (company as { persona?: Persona } | undefined)?.persona ?? "CORPORATE";
  const isFounder = persona === "FOUNDER";

  /**
   * The nav this company's package actually includes.
   *
   * The same features the route guards read, from the same query, so a hidden
   * item and a blocked route can never disagree. Memoised on the three flags
   * rather than the object, which is rebuilt on every render.
   */
  const features = usePackage();
  const { groups, items } = forPackage(features);
  const legalGroups = useMemo(
    () => groups(LEGAL_GROUPS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [features.executive, features.bulkReview, features.playbookEditing],
  );
  const founderItems = useMemo(
    () => items(FOUNDER_ITEMS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [features.executive, features.bulkReview, features.playbookEditing],
  );

  /**
   * Which sub-menus are expanded. All of them, on load.
   *
   * This used to open only the group containing the current route, which meant
   * two of the three sat collapsed and most of the product was invisible until
   * you guessed which heading hid it. The nav is twelve items; it fits. A
   * reader can still collapse a group, and that choice lasts for the session.
   */
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const g of LEGAL_GROUPS) init[g.label] = true;
    return init;
  });

  // Keep the active item visible. Groups start open, so this only matters
  // after someone has collapsed one and then navigated into it.
  useEffect(() => {
    const g = legalGroups.find((gr) => groupHasActive(location.pathname, gr));
    if (g) setOpenGroups((prev) => (prev[g.label] ? prev : { ...prev, [g.label]: true }));
  }, [location.pathname, legalGroups]);

  const renderLeaf = ({ to, icon: Icon, label }: NavItem) => {
    const active = isPathActive(location.pathname, to);
    return (
      <Link
        key={to}
        to={to}
        onClick={() => setOpen(false)}
        className={`nav-item ${active ? "nav-item-active" : ""}`}
      >
        <Icon size={16} className="shrink-0" style={{ color: active ? "var(--nav-icon-active)" : "var(--nav-icon)" }} />
        {label}
      </Link>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-20 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-30 w-60 flex flex-col
          bg-sidebar text-sidebar-foreground border-r border-sidebar-border
          transition-transform duration-200
          ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Logo */}
        <Link to="/" className="flex items-center px-5 py-4 border-b border-sidebar-border hover:opacity-80 transition-opacity">
          {/* The nav rail is a deep band on both brands. */}
          <Wordmark size={24} light />
        </Link>

        {/* Company chip */}
        {company && (
          <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-sidebar-accent/60 border border-sidebar-border">
            <div className="text-xs font-medium text-sidebar-foreground/90 truncate">{company.name}</div>
            <div className="text-[10px] text-sidebar-foreground/50 truncate">
              {isFounder ? (persona === "FOUNDER" ? "Founder" : "Investor") : company.sector}
            </div>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {isFounder
            ? founderItems.map(renderLeaf)
            : legalGroups.map((group) => {
                const isOpen = !!openGroups[group.label];
                const hasActive = groupHasActive(location.pathname, group);
                const GIcon = group.icon;
                return (
                  <div key={group.label} className="space-y-0.5">
                    <button
                      onClick={() => setOpenGroups((prev) => ({ ...prev, [group.label]: !prev[group.label] }))}
                      className="nav-item w-full justify-between"
                      aria-expanded={isOpen}
                    >
                      <span className="flex items-center gap-3">
                        <GIcon size={16} className="shrink-0" style={{ color: hasActive ? "var(--nav-icon-active)" : "var(--nav-icon)" }} />
                        {group.label}
                      </span>
                      <ChevronDown
                        size={14}
                        className="shrink-0 transition-transform"
                        style={{ color: "var(--nav-icon)", transform: isOpen ? "none" : "rotate(-90deg)" }}
                      />
                    </button>
                    {isOpen && (
                      <div className="ml-4 pl-2 border-l border-sidebar-border space-y-0.5">
                        {group.items.map(renderLeaf)}
                      </div>
                    )}
                  </div>
                );
              })}
        </nav>

        {/* Footer */}
        <div className="px-3 py-4 border-t border-sidebar-border space-y-0.5">
          <button
            className={`nav-item w-full ${isPathActive(location.pathname, "/settings") ? "nav-item-active" : ""}`}
            onClick={() => { setOpen(false); navigate("/settings"); }}
          >
            <Settings size={16} className="shrink-0" style={{ color: isPathActive(location.pathname, "/settings") ? "var(--nav-icon-active)" : "var(--nav-icon)" }} />
            Settings
          </button>
          <button
            // --sidebar-danger: a red chosen against navy is not legible on brown,
            // and this is the one control a reader must not misread.
            className="nav-item w-full"
            style={{ color: "var(--sidebar-danger)" }}
            onClick={() => logout.mutate()}
          >
            <LogOut size={16} className="shrink-0" />
            Sign out
          </button>
          {user && (
            <div className="px-3 pt-3 text-[11px] text-sidebar-foreground/40 truncate">
              {user.email}
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile topbar */}
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
          <button onClick={() => setOpen(true)}>
            <Menu size={20} />
          </button>
          <span className="font-semibold text-sm">{BRAND}</span>
        </div>

        {/* Light theme applied app-wide: the content area renders on the light
            canvas while the navy navigation rail (above, outside this scope) stays. */}
        <main className="flex-1 overflow-y-auto theme-light bg-background">
          <TrialBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
