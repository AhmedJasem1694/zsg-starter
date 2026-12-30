import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./client/index.html", "./client/src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      /**
       * The five-size type scale from styles/tokens.css. Named for what a
       * thing is rather than how big it is, so "make it smaller" has to become
       * "this is a label, not body" before it can be done.
       */
      fontSize: {
        /**
         * Tailwind's own names, pointed at the scale.
         *
         * xs, sm and lg already measured 12, 14 and 18px, which are exactly
         * the label, body and title steps, so this is a rename rather than a
         * resize: 1,084 existing uses land on the scale without moving a
         * pixel. The sizes with no equivalent (base, xl and up) are left
         * alone and migrated at the call site.
         */
        xs: ["var(--text-label)", { lineHeight: "var(--leading-label)" }],
        sm: ["var(--text-body)", { lineHeight: "var(--leading-body)" }],
        lg: ["var(--text-title)", { lineHeight: "var(--leading-title)" }],
        display: ["var(--text-display)", { lineHeight: "var(--leading-display)" }],
        title: ["var(--text-title)", { lineHeight: "var(--leading-title)" }],
        body: ["var(--text-body)", { lineHeight: "var(--leading-body)" }],
        label: ["var(--text-label)", { lineHeight: "var(--leading-label)" }],
        micro: ["var(--text-micro)", { lineHeight: "var(--leading-micro)" }],
      },
      transitionTimingFunction: { base: "var(--motion-ease)" },
      transitionDuration: { base: "var(--motion-duration)" },
      /**
       * One radius, reached by every name.
       *
       * shadcn's generated components reach for rounded-sm, -md, -lg and -xl,
       * and the app already used five. Rather than edit twelve vendored files
       * and then police every future one, every name resolves to the same
       * token. rounded-full is untouched: a pill is a shape, not a radius.
       */
      borderRadius: {
        sm: "var(--radius-base)",
        md: "var(--radius-base)",
        lg: "var(--radius-base)",
        xl: "var(--radius-base)",
        "2xl": "var(--radius-base)",
      },
      /**
       * One resting elevation, and one for things that genuinely sit above the
       * page. Every Tailwind shadow name collapses onto those two, for the
       * same reason as the radii.
       */
      boxShadow: {
        sm: "var(--shadow-base)",
        DEFAULT: "var(--shadow-base)",
        md: "var(--shadow-base)",
        soft: "var(--shadow-base)",
        lg: "var(--shadow-overlay)",
        xl: "var(--shadow-overlay)",
        "2xl": "var(--shadow-overlay)",
        raised: "var(--shadow-overlay)",
      },
      colors: {
        /**
         * One severity palette, from styles/tokens.css, used identically in
         * badges, table rows, the split view and any chart.
         *
         * It lives inside THIS colors object deliberately. There are two
         * `colors` keys in this extend block and the later one wins, so a
         * severity palette declared in its own block above is silently
         * discarded. That is not hypothetical: it happened on the way in, and
         * the comment a few lines down warns about the same thing.
         */
        /**
         * The marketing page's two bands, from the theme. The sections name
         * the band rather than the colour, so the same markup paints sand and
         * brown under Vidimus and paper and navy under Zane.
         */
        band: {
          page: "var(--band-page)",
          "page-ink": "var(--band-page-ink)",
          deep: "var(--band-deep)",
          "deep-ink": "var(--band-deep-ink)",
          "page-muted": "var(--band-page-muted)",
          "deep-muted": "var(--band-deep-muted)",
        },
        rule: { page: "var(--rule-page)", deep: "var(--rule-deep)" },
        /** The mark colour itself, as opposed to shadcn's --accent surface. */
        "accent-ink": "rgb(var(--accent-ink-rgb) / <alpha-value>)",
        cta: {
          DEFAULT: "var(--cta)",
          ink: "var(--cta-ink)",
          hover: "var(--cta-hover)",
          /* The same button where it sits on the deep band, which on a brown
             brand must invert or it disappears into its own background. */
          deep: "var(--cta-deep)",
          "deep-ink": "var(--cta-deep-ink)",
          "deep-hover": "var(--cta-deep-hover)",
        },
        /** RAG as a band of colour rather than as text. See the theme files. */
        bar: {
          red: "var(--bar-red)",
          amber: "var(--bar-amber)",
          green: "var(--bar-green)",
        },
        "accent-tint": "var(--accent-tint)",
        "info-ink": "var(--info-ink)",
        "accent-soft": "rgb(var(--accent-soft-rgb) / <alpha-value>)",
        "accent-light": "rgb(var(--accent-light-rgb) / <alpha-value>)",
        "accent-deep": "rgb(var(--accent-deep-rgb) / <alpha-value>)",
        "accent-deepest": "rgb(var(--accent-deepest-rgb) / <alpha-value>)",
        "info-tint": "var(--info-tint)",
        "accent-ink-hover": "var(--accent-ink-hover)",
        "title-ink": "var(--title-ink)",
        "label-ink": "var(--label-ink)",
        "muted-ink": "var(--muted-ink)",
        "accent-contrast": "var(--accent-contrast)",
        severity: {
          red: {
            DEFAULT: "var(--sev-red-fg)",
            surface: "var(--sev-red-surface)",
            border: "var(--sev-red-border)",
          },
          amber: {
            DEFAULT: "var(--sev-amber-fg)",
            surface: "var(--sev-amber-surface)",
            border: "var(--sev-amber-border)",
          },
          green: {
            DEFAULT: "var(--sev-green-fg)",
            surface: "var(--sev-green-surface)",
            border: "var(--sev-green-border)",
          },
          neutral: {
            DEFAULT: "var(--sev-neutral-fg)",
            surface: "var(--sev-neutral-surface)",
            border: "var(--sev-neutral-border)",
          },
        },
        // ── Zane design tokens (design elevation pass) ──────────────────
        // Backgrounds: navy-950 hero near-black, navy-900 deep sections,
        // navy-800 card surfaces. paper/ink for light sections.
        // cobalt is THE accent, used sparingly, one accent per viewport.
        navy: {
          950: "#060A14",
          900: "#080E1C",
          800: "#0C1322",
          700: "#1E293B",
        },
        paper: "#FAFAF8",
        ink: "#0B1020",
        // cobalt / cobalt-hover / cobalt-light live in the flat token block
        // below (duplicate object keys would silently override these).
        line: {
          dark: "#1E293B",
          light: "#E2E8F0",
        },
        // Flat / base colors (regular buttons)
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
          border: "hsl(var(--card-border) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "hsl(var(--popover) / <alpha-value>)",
          foreground: "hsl(var(--popover-foreground) / <alpha-value>)",
          border: "hsl(var(--popover-border) / <alpha-value>)",
        },
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
          border: "var(--primary-border)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
          foreground: "hsl(var(--secondary-foreground) / <alpha-value>)",
          border: "var(--secondary-border)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted) / <alpha-value>)",
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
          border: "var(--muted-border)",
        },
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
          border: "var(--accent-border)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
          border: "var(--destructive-border)",
        },
        ring: "hsl(var(--ring) / <alpha-value>)",
        chart: {
          "1": "hsl(var(--chart-1) / <alpha-value>)",
          "2": "hsl(var(--chart-2) / <alpha-value>)",
          "3": "hsl(var(--chart-3) / <alpha-value>)",
          "4": "hsl(var(--chart-4) / <alpha-value>)",
          "5": "hsl(var(--chart-5) / <alpha-value>)",
        },
        sidebar: {
          ring: "hsl(var(--sidebar-ring) / <alpha-value>)",
          DEFAULT: "hsl(var(--sidebar) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-foreground) / <alpha-value>)",
          border: "hsl(var(--sidebar-border) / <alpha-value>)",
        },
        "sidebar-primary": {
          DEFAULT: "hsl(var(--sidebar-primary) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-primary-foreground) / <alpha-value>)",
          border: "var(--sidebar-primary-border)",
        },
        "sidebar-accent": {
          DEFAULT: "hsl(var(--sidebar-accent) / <alpha-value>)",
          foreground: "hsl(var(--sidebar-accent-foreground) / <alpha-value>)",
          border: "var(--sidebar-accent-border)"
        },
        status: {
          online: "rgb(34 197 94)",
          away: "rgb(245 158 11)",
          busy: "rgb(239 68 68)",
          offline: "rgb(156 163 175)",
        },
        // ── Zane design system tokens ────────────────────────────────────
        // Navy backgrounds
        "navy-bg":       "#080E1C",
        "navy-card":     "#0C1322",
        "navy-elevated": "#111827",
        "navy-surface":  "#1E293B",
        "navy-hover":    "#1A2540",
        // Cobalt action, hover darkens (calmer than the old lighter hover)
        "cobalt":         "#2563EB",
        "cobalt-hover":   "#1D4ED8",
        "cobalt-light":   "#3B82F6",
        "cobalt-pressed": "#1D4ED8",
        "cobalt-subtle":  "#1E3A5F",
        "cobalt-ghost":   "#172B4D",
        // Risk - RED (muted dark)
        "risk-red":        "#B91C1C",
        "risk-red-bg":     "#1F0A0A",
        "risk-red-border": "#450A0A",
        "risk-red-text":   "#FCA5A5",
        // Risk - AMBER (muted dark)
        "risk-amber":        "#B45309",
        "risk-amber-bg":     "#1C0F00",
        "risk-amber-border": "#431407",
        "risk-amber-text":   "#FCD34D",
        // Risk - GREEN (muted dark)
        "risk-green":        "#15803D",
        "risk-green-bg":     "#052E16",
        "risk-green-border": "#14532D",
        "risk-green-text":   "#86EFAC",
        // Risk - GREY
        "risk-grey":        "#475569",
        "risk-grey-bg":     "#0F172A",
        "risk-grey-text":   "#94A3B8",
        // Borders
        "border-subtle":  "#1E293B",
        "border-default": "#334155",
        "border-strong":  "#475569",
        // Text
        "slate-text":      "#F1F5F9",
        "slate-secondary": "#94A3B8",
        "slate-tertiary":  "#64748B",
        "slate-accent":    "#60A5FA",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-serif)"],
        mono: ["var(--font-mono)"],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
} satisfies Config;
