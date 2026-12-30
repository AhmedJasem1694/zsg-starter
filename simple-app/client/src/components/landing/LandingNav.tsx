/**
 * Marketing navigation.
 *
 * Solid navy at the top of the page, translucent once the reader scrolls, so
 * the bar reads as part of the hero until it has to separate from the content
 * behind it. Collapses to a disclosure under 768px.
 *
 * Sign in is kept: /login is a live route rendering the Login page, so the link
 * goes somewhere. It sits far right as a quiet text link rather than competing
 * with the one thing this page is asking for.
 */

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
// Dispatches by brand: ZaneLogo for the legal brand, untouched, and the
// drawn vidimus wordmark for the business one.
import { Wordmark } from "../wordmark";
import { NAV } from "../../content/homepage";
import { brand } from "../../lib/brand";

export function LandingNav({
  onAnchorClick,
}: {
  /** Smooth-scroll handler owned by the page, so the nav holds no scroll state. */
  onAnchorClick: (e: MouseEvent<HTMLAnchorElement>, href: string) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  // Solid at the top, translucent once the page moves under it.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // A menu left open while the viewport grows would hide behind the desktop bar.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const close = () => { if (mq.matches) setOpen(false); };
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, []);

  /**
   * While the disclosure is open it is the only thing on screen, so focus must
   * stay inside it: Tab from the last item returns to the trigger, and Escape
   * closes and hands focus back. Without this a keyboard reader tabs straight
   * past the menu into the page behind it, which is still rendered.
   */
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const focusable = () => {
      const panel = menuRef.current;
      if (!panel) return [] as HTMLElement[];
      return Array.from(
        panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ).filter((el) => el.offsetParent !== null);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;

      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === triggerRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    focusable()[0]?.focus();
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const handleAnchor = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    setOpen(false);
    onAnchorClick(e, href);
  };

  return (
    <header
      className="sticky top-0 z-30 border-b transition-colors duration-300"
      style={{
        background: scrolled ? "var(--nav-scrolled)" : "var(--nav)",
        // Glass on scroll is Zane's. Vidimus sets --nav-blur to none, so the
        // same markup gives an opaque brown bar rather than a frosted one.
        backdropFilter: scrolled ? "var(--nav-blur)" : "none",
        borderColor: scrolled ? "var(--nav-rule)" : "transparent",
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/" className="shrink-0 hover:opacity-80 transition-opacity">
          {/* The nav sits on the deep band, not on the page background. */}
          <Wordmark size={24} light />
        </Link>

        {/* Desktop */}
        <nav className="hidden md:flex items-center gap-7 text-xs" aria-label="Primary">
          {brand().navLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={(e) => handleAnchor(e, l.href)}
              className="text-band-deep-muted hover:text-band-deep-ink transition-colors duration-300"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          <Link
            to={NAV.signInHref}
            className="px-3 py-1.5 text-sm text-band-deep-muted hover:text-band-deep-muted transition-colors duration-300"
          >
            {NAV.signInLabel}
          </Link>
          <a
            href={NAV.ctaHref}
            onClick={(e) => handleAnchor(e, NAV.ctaHref)}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-cta-deep hover:bg-cta-deep-hover text-cta-deep-ink text-sm font-medium rounded-lg transition-[background-color,box-shadow] duration-150 ease-out"
          >
            {NAV.ctaLabel} <ArrowRight size={13} />
          </a>
        </div>

        {/* Mobile trigger */}
        <button
          ref={triggerRef}
          type="button"
          className="md:hidden p-2 -mr-2 text-band-deep-muted hover:text-band-deep-ink transition-colors"
          aria-expanded={open}
          aria-controls="landing-menu"
          aria-label={open ? NAV.menuCloseLabel : NAV.menuOpenLabel}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu. hidden keeps it out of the a11y tree when closed. */}
      <div
        ref={menuRef}
        id="landing-menu"
        hidden={!open}
        className="md:hidden border-t border-rule-deep/60 px-4 pb-4 pt-2"
        style={{ background: "var(--nav)" }}
      >
        <nav className="flex flex-col" aria-label="Primary">
          {brand().navLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={(e) => handleAnchor(e, l.href)}
              className="py-3 text-sm text-band-deep-muted hover:text-band-deep-ink border-b border-rule-deep/40 transition-colors"
            >
              {l.label}
            </a>
          ))}
          <a
            href={NAV.ctaHref}
            onClick={(e) => handleAnchor(e, NAV.ctaHref)}
            className="mt-4 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-cta-deep hover:bg-cta-deep-hover text-cta-deep-ink text-sm font-medium rounded-lg transition-colors"
          >
            {NAV.ctaLabel} <ArrowRight size={14} />
          </a>
          <Link
            to={NAV.signInHref}
            className="mt-3 text-center py-2 text-sm text-band-deep-muted hover:text-band-deep-muted transition-colors"
          >
            {NAV.signInLabel}
          </Link>
        </nav>
      </div>
    </header>
  );
}
