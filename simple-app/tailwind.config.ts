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
        /**
         * The foreground and surface of each band are declared as channels so
         * an opacity modifier works on them. text-severity-amber/80 and
         * bg-severity-red-surface/40 both appear in the application, and a
         * var() holding a hex cannot take an alpha: Tailwind drops the utility
         * and the element paints nothing. The hex spelling stays as --sev-*-fg
         * for SVG and plain CSS; a test asserts the two agree in every scope.
         *
         * The border takes no modifier anywhere, so it stays a plain var.
         */
        severity: {
          red: {
            DEFAULT: "rgb(var(--sev-red-fg-rgb) / <alpha-value>)",
            surface: "rgb(var(--sev-red-surface-rgb) / <alpha-value>)",
            border: "var(--sev-red-border)",
            edge: "var(--sev-red-edge)",
            wash: "var(--sev-red-wash)",
            "wash-edge": "var(--sev-red-wash-edge)",
            tint: "var(--sev-red-tint)",
            "tint-edge": "var(--sev-red-tint-edge)",
          },
          amber: {
            DEFAULT: "rgb(var(--sev-amber-fg-rgb) / <alpha-value>)",
            surface: "rgb(var(--sev-amber-surface-rgb) / <alpha-value>)",
            border: "var(--sev-amber-border)",
            edge: "var(--sev-amber-edge)",
            wash: "var(--sev-amber-wash)",
            "wash-edge": "var(--sev-amber-wash-edge)",
          },
          green: {
            DEFAULT: "rgb(var(--sev-green-fg-rgb) / <alpha-value>)",
            surface: "rgb(var(--sev-green-surface-rgb) / <alpha-value>)",
            border: "var(--sev-green-border)",
            edge: "var(--sev-green-edge)",
            strong: "var(--sev-green-strong)",
          },
          neutral: {
            DEFAULT: "rgb(var(--sev-neutral-fg-rgb) / <alpha-value>)",
            surface: "rgb(var(--sev-neutral-surface-rgb) / <alpha-value>)",
            border: "var(--sev-neutral-border)",
          },
        },
        /**
         * Severity at the other end of the scale: the login, register,
         * onboarding and error pages are dark and are not inside .theme-light,
         * so a warning there needs light text on a near-black ground. These
         * were already in this file as flat risk-* hexes; they now read the
         * theme, so the business brand reaches them too.
         */
        risk: {
          "red-fg": "rgb(var(--risk-red-fg-rgb) / <alpha-value>)",
          "red-surface": "var(--risk-red-surface)",
          "red-surface-hover": "var(--risk-red-surface-hover)",
          "red-border": "rgb(var(--risk-red-border-rgb) / <alpha-value>)",
          "red-border-hover": "var(--risk-red-border-hover)",
          "amber-fg": "rgb(var(--risk-amber-fg-rgb) / <alpha-value>)",
          "amber-surface": "var(--risk-amber-surface)",
          "amber-border": "var(--risk-amber-border)",
          "green-fg": "rgb(var(--risk-green-fg-rgb) / <alpha-value>)",
          "green-surface": "var(--risk-green-surface)",
          "green-border": "var(--risk-green-border)",
          "neutral-fg": "rgb(var(--risk-neutral-fg-rgb) / <alpha-value>)",
          "neutral-surface": "var(--risk-neutral-surface)",
          "neutral-border": "var(--risk-neutral-border)",
          "pill-ink": "var(--risk-pill-ink)",
        },
        /** The application's own surfaces, hairlines and prose steps. */
        surface: {
          page: "var(--surface-page)",
          card: "rgb(var(--surface-card-rgb) / <alpha-value>)",
          sunken: "var(--surface-sunken)",
          "sunken-cool": "var(--surface-sunken-cool)",
          deep: "var(--surface-deep)",
          "deep-raised": "var(--surface-deep-raised)",
        },
        "heading-ink": "var(--heading-ink)",
        "body-ink": {
          DEFAULT: "var(--body-ink)",
          soft: "var(--body-ink-soft)",
        },
        /** A rule proposed but not yet accepted. Its own hue, not the accent. */
        suggest: {
          DEFAULT: "rgb(var(--suggest-ink-rgb) / <alpha-value>)",
          deep: "var(--suggest-deep)",
          light: "var(--suggest-light)",
          tint: "var(--suggest-tint)",
          "tint-strong": "var(--suggest-tint-strong)",
          border: "var(--suggest-border)",
          deepest: "var(--suggest-deepest)",
        },
        info: {
          wash: "var(--info-wash)",
          "wash-deep": "var(--info-wash-deep)",
          edge: "var(--info-edge)",
          "edge-soft": "rgb(var(--info-edge-soft-rgb) / <alpha-value>)",
          "edge-wash": "var(--info-edge-wash)",
          surface: "var(--info-surface)",
          border: "var(--info-border)",
        },
        /** The contract itself: paper rather than screen, on both brands. */
        doc: {
          page: "var(--doc-page)",
          header: "var(--doc-header)",
          rule: "var(--doc-rule)",
          highlight: "var(--doc-highlight)",
          divider: "var(--doc-divider)",
        },
        /**
         * The deep grounds, the light band and the two hairlines, as roles.
         *
         * These were four blocks of Zane's own hexes sitting in a config both
         * brands read, which is the exact thing the theme files exist to stop:
         * bg-navy-900 painted deep navy whichever brand was rendering. Each now
         * points at the role whose Zane value is the hex it replaced, so the
         * legal brand resolves to the same colour it always did and the
         * business brand finally reaches these utilities at all.
         *
         * navy-* keeps its name because 14 call sites use it and renaming the
         * utility is a change to the markup rather than to the palette. The
         * name is Zane's; the value is now the brand's.
         */
        navy: {
          950: "var(--nav)",               // #060A14 on Zane, the near-black hero
          900: "var(--band-deep)",         // #080E1C, deep sections
          800: "var(--band-deep-panel)",   // #0C1322, a card on the deep band
          700: "var(--rule-deep)",         // #1E293B, the hairline on dark
        },
        paper: "var(--band-page)",    // #FAFAF8 on Zane
        ink: "var(--band-page-ink)",  // #0B1020 on Zane
        // cobalt / cobalt-hover / cobalt-light live in the flat token block
        // below (duplicate object keys would silently override these).
        //
        // line.DEFAULT and line.strong are the application's hairline; line.dark
        // and line.light are the marketing bands' rules. One key, because two
        // `line` keys in this object would discard whichever came first, which
        // is the failure the comment above the severity palette describes.
        line: {
          DEFAULT: "rgb(var(--line-rgb) / <alpha-value>)",
          strong: "var(--line-strong)",
          strongest: "var(--line-strongest)",
          /**
           * Still Zane's hex, and the only entry in this block that is.
           *
           * `border-line-dark/60` is live markup on the legal homepage and in
           * the 404. The modifier works today precisely because this is a hex:
           * Tailwind rewrites the colour at build time and cannot inject an
           * alpha into a var(), so pointing this at --rule-deep would drop both
           * utilities and delete a border from the legal homepage, which is the
           * one file this pass must not change.
           *
           * Making it a role needs a channel twin for --rule-deep, and Vidimus
           * cannot have one while its value is an rgba() rather than a hex. That
           * is a decision about the business brand's marketing rule, so it waits
           * for its own commit rather than being quietly half-made here.
           */
          dark: "#1E293B",
          light: "var(--rule-page)",  // #E2E8F0 on Zane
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
        /**
         * ── What used to be here ─────────────────────────────────────────
         *
         * Thirty flat keys spelling Zane's palette a second time: navy-bg,
         * cobalt, cobalt-hover, the four risk-* bands, border-subtle and the
         * slate-* text steps. Every one was a hex in a config both brands read.
         *
         * They are gone rather than repointed, because each was a second
         * spelling of a colour the theme already names, and two spellings of one
         * colour is the thing this project has been bitten by three times.
         * cobalt and cobalt-hover had eleven call sites between them and now
         * resolve through the roles below; the remaining twenty-three keys had
         * none at all, so removing them changes no generated class.
         *
         * Nothing is lost: --accent-ink is this brand's cobalt, --accent-deep
         * its hover, navy-* above carries the grounds, and the risk-* family
         * further up carries severity on a dark ground. If a utility is wanted
         * back, give it a role, not a hex.
         */
        cobalt: "rgb(var(--accent-ink-rgb) / <alpha-value>)",       // #2563EB on Zane
        "cobalt-hover": "rgb(var(--accent-deep-rgb) / <alpha-value>)", // #1D4ED8
        "cobalt-light": "rgb(var(--accent-soft-rgb) / <alpha-value>)", // #3B82F6
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-serif)"],
        mono: ["var(--font-mono)"],
        /**
         * The two faces a brand actually names: the title face and the
         * interface face. Both variables existed in both themes and nothing
         * read either of them, so Vidimus declared Fraunces and Inter and the
         * declaration reached nothing. `body` is font-ui now and the display
         * roles in index.css resolve the title face, so a brand that changes
         * its type changes it here and nowhere else.
         */
        display: ["var(--font-display)"],
        ui: ["var(--font-ui)"],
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
