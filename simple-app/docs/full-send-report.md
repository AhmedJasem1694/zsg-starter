# Full send: what shipped, what it was checked against, what is still blocked

Both brands to demo grade, from `c059c04`. The five workstreams landed by
`e0fcd59` in 18 commits, 118 files, +5,551 / -1,125; this report and the
accessibility fix below are the commits after it.

Live and verified while writing this. `www.zanelegal.ai` and
`zsg-starter-production-46715e95.up.railway.app` both report `commit:
"e0fcd59"`, which is `HEAD`, and resolve to `brand.id` `legal` and `business`
respectively.

Every number below was measured for this report rather than carried over from
the workers' own accounts. Where the two disagree, the measurement here is the
one to trust, and the method is given so it can be repeated.

---

## The gates

Run against a production build served by `scripts/serve-built.ts`, which has no
database behind it.

```bash
npm run build
DIST="$PWD/dist/public" BUSINESS_HOST=business.localhost PORT=3123 \
  npx tsx scripts/serve-built.ts &
npx tsx scripts/gate.ts
```

| # | Gate | Result |
|---|---|---|
| 1 | Typecheck and tests | **PASS**, 411 tests across 28 files |
| 2 | Performance, from the browser's own timings | **PASS**, legal FCP 348ms LCP 1,012ms CLS 0 802kB; business FCP 304ms LCP 1,200ms CLS 0 793kB |
| 2.1 | Accessibility audit | **PASS**, no findings on either brand |
| 3 | No cross-brand name in any rendered page | **PASS**, 14 pages |
| 4 | No forbidden claim on any marketing page | **PASS**, 12 pages against 17 forbidden claims each |
| 5 | Legal brand identical to baseline | **PASS**, 7 captures identical |

Gate 2's figures are timings and move a little between runs; these are from
the run at this commit.

**Gate 5 was the last one to go green, and only after the change it caught was
accepted.** It failed on `approvals.webp` for as long as the baseline predated
worker B: the app is shared between brands, so B's "j k to move" hint is a
change to the legal brand as much as to the business one. Four of five screens
were identical throughout, which is what made the one difference readable as a
decision rather than as damage.

The baseline has now been re-taken and committed to `test/baseline`, so that
hint is part of what the legal brand is. It was not updated to make the gate go
green; it was updated once the change was accepted, which is the only reason a
baseline may move.

Two things changed with it. The baseline lives in the repository instead of in
`/tmp`, where it had been all along and where it is one reboot from gone. And
gate 5 takes its own captures now rather than expecting them to have been made,
passing back the day recorded beside the baseline, so the two sides cannot
disagree about what day it is. `npx tsx scripts/gate.ts` with no environment at
all is the whole run.

**Gate 2.1 was 65 findings, and the allowance is what kept them.** Every one
was `target-size`, WCAG 2.2 AA 2.5.8: a pointer target at least 24 by 24 CSS
pixels. The gate passed anyway, on a rule saying that if every finding was
`target-size` it did not count, because Lighthouse does not score that rule.

All 65 are fixed and the allowance is gone with them. A gate that names a rule
it will forgive forgives it forever, which is exactly what happened: the count
sat at 65 across three merges without once failing anything.

Every finding was a nav or footer link, wide enough and 17 or 22 pixels tall,
because a line of `text-xs` is 17 pixels and nothing had given the link a box
of its own. They are the links a reader reaches for on a phone, which is the
case the rule is about. The fix is one utility, `.tap`, on 20 link call sites
in six components, several of them inside a `.map()` and so standing for more
than one rendered link: `inline-flex` with `align-items: center` and
`min-height: 24px`, so the box grows around the text's own centre line rather
than pushing it down the way padding would.

What it cost in layout, measured per container by neutralising the rule in the
page and re-measuring rather than by eye:

| | before | after | |
|---|---|---|---|
| Legal homepage, whole page | 7,938 | 7,938 | **unchanged**: the nav row grew 17 to 24 internally and taller siblings absorbed it |
| Legal `/security`, footer | 82 | 89 | +7px |
| Business homepage, footer grid | 296 | 305 | +9px |
| Business `/security`, footer | 82 | 89 | +7px |

Nothing the app screens render uses these components, so gate 5 is unaffected
by it: the four identical captures stayed identical.

---

## What shipped

### A. Design system, and the app re-skin

The one that made the business brand more than a shell.

| | before | after | how it was measured |
|---|---|---|---|
| Hex literals in `client/src/**/*.tsx` | 1,104 | **16** | `grep -rhoE '#[0-9a-fA-F]{3,8}\b' --include='*.tsx'` at `c059c04^` and at `HEAD` |
| Roles in Zane's base scope | 116 | **195** | declarations inside `html.theme-zane { … }` in `zane.css` |

All 16 remaining literals are in the three files each brand draws for itself:
`ZaneLogo.tsx`, `VidimusWordmark.tsx` and `LegalLanding.tsx`. A colour in one
of those is that brand's own mark or its own page.

Every new role carries Zane's value byte-identical to the literal it replaced,
which is what makes the legal brand provably unchanged rather than
tested-and-hopefully-unchanged. Surfaces, lines and inks are declared in the
base scope only, so they resolve the same inside and outside `.theme-light`.

Both themes now declare a dark scope that reaches the body. That needed the
selector `html.theme-X.dark, html.theme-X.dark .theme-light` at (0,3,1), which
beats the light canvas at (0,2,1), and the block placed last in the file.
`scripts/verify-dark.ts` forces the class in a browser and reports 8 of 8
values moving on both brands, including the real computed `background`. There
is no toggle and no provider, and a test holds it that way.

### B. The four screens

Approvals, Patterns, Portfolio and the dashboard list: structure and
interaction, no new data and no new routes.

Three of the four announced themselves with "Loading approvals…" in muted text,
centred in an empty card. That reads as an arrived-and-empty page, which is the
same picture an empty queue gives, and it is one line tall where the content is
not, so each screen jumped when its query landed. They draw placeholders shaped
like the rows now. The `.skeleton` class and `--skeleton-sheen` already existed
and nothing had ever used them.

j and k move down and up, arrows too, Escape hands the page back. It moves real
DOM focus rather than keeping a selection of its own, because a second cursor
disagrees with the browser's the moment anyone presses Tab. That requirement
found a real gap: the dashboard's document rows were bare `<div onClick>`, so
the whole list was unreachable without a mouse.

### C. Copy and claims

Both homepages held to `ALLOWED_CLAIMS`, and two holes in the enforcement
closed rather than two sentences reworded.

**The scope check was one-sided.** `referencedClaims()` resolved claim ids and
threw on an unknown one, which is what it was for, but only the legal
homepage checked the `brand` field. So the legal page could not borrow a
business claim while the business page quietly borrowed a legal one, and it
did: it named `playbook-baseline` in two sections, an entry scoped `legal`
because it ends "and can be edited" and playbook editing is exactly what the
business package does not grant. Both homepages check the scope now and throw
at module load with the reason.

**Both brand-name guards were case-sensitive.** They matched `/\bZane\b/`, so
`ZANE/US`, used as a speaker marker in the negotiation transcript handed to the
model, walked straight past a sweep that had already been declared finished.
That guard was mine. Both halves now match the wordmark as well as the name,
and underscored field names and route segments stay exempt, because an
underscore leaves no word boundary beside it.

Separately, and on the lead's side rather than C's: gate 4 now scans the
rendered page per sentence with a negation guard, which is what lets the
security page say "No encryption at rest" without being read as claiming it.

### D. Imagery and the mark

The V is generated from a broad-nib model: a constant nib offset vector, so the
thick-to-thin contrast is a consequence of the angle the pen is held at rather
than two chosen widths. Measured 21.4 thick against 10.2 thin, 2.09:1.

The wordmark is kerned against the letter's own stroke rather than its bounding
box. The box's right edge is the tip of the exit flourish, in the air above the
writing line, and spacing from it put 54.6 units of white where the word's own
rhythm is 6.13. The anchor is now solved so the closest approach between the V
and the i equals the i-to-d neck, and it comes out identical to four decimal
places on all three flourishes, because below the flourish they are the same
stroke.

### E. Production proof

Partly delivered, and the blocked half is named below.

| Checked | Result |
|---|---|
| Both hosts serve | 200 on `www.zanelegal.ai` and on the business host |
| Deployed commit | `e0fcd59` on both, equal to `HEAD` |
| Brand resolution | `legal` / `business`, `matched: true` on both |
| Cookies | `.zanelegal.ai` on legal, host-scoped on business, which is the `up.railway.app` public-suffix case |
| Icons and share card | all ten asset URLs 200 with the right content types, per brand |
| Backups | scheduled 03:00, 7 kept, off-site, latest 4.8MB and 11.5 hours old, `healthy: true` |
| Uploads backup | configured, last run succeeded |

---

## Three things in the brief that could not be built as written

These are not omissions. Each was specified, each is unbuildable as specified,
and the reason is recorded so the next person does not try again.

**1. "Signed outside authority" as a dashboard figure.** Forbidden outright by
`NOT_YET_CLAIMS.out-of-authority-detection`: *"Nothing in the product inspects a
signature against an authority limit. Do not imply after-the-fact policing of
who signed what."* The third figure stays `totalReviewed`, which is backed and
is the denominator the other two are read against. `FiguresBand.tsx` carries
the reasoning beside the figure.

**2. "Zero Zane in the built bundle."** One bundle serves both hosts, so
`BRANDS` must carry both names for the server to pick one per request. This is
architectural, not an oversight. The reachable version is zero in the
**rendered** page, which is gate 3 and which passes on 14 pages.

**3. Lighthouse 90+.** Not installed, and installing it is a download nobody
authorised. Gate 2 measures the same quantities Lighthouse scores from, taken
from the browser directly, and gate 2.1 is an axe-equivalent audit in
`scripts/audit-a11y.ts`. Neither produces a Lighthouse number and neither is
claimed to.

---

## Blocked

**A live signed-in run on production.** Needs the demo account credentials for
`www.zanelegal.ai`. The local `.env` holds a pre-rotation PocketBase password.
Driving a live customer-facing deployment with credentials I do not have is not
something to improvise.

**Email.** `/api/health` on production reports, verbatim:

```json
"email": { "configured": false, "transport": "none", "missing": ["RESEND_API_KEY"] }
```

Two separate blockers, not one. `RESEND_API_KEY` is unset, and separately
`zanelegal.ai` publishes no Resend records at all, so even once the key is set
the sending domain is unverified and every send returns 403. The records cannot
be written in advance: Resend generates the DKIM keypair when the domain is
added and the MX value embeds the assigned SES region. The order is add the
domain in Resend, read the records it produces, publish those, then verify, and
`CLAUDE.md` has the four records and the two Namecheap traps.

**OpenRouter credit state** is unknown from here. The key is set locally; what
it can spend is not visible without the dashboard.

None of these were worked around.

---

## What went wrong, and what it cost

Kept because each one is a trap that will be walked into again.

**A tolerance the width of the defect.** Every shipped wordmark SVG ended 0.01
units short of its own word, because the viewport was measured against
`textAnchor`'s exact value and the rounded one was written into the file. The
test that should have caught it asserted `>= anchor + WORD_W - 0.01`. A
tolerance that exactly absorbs the bug is indistinguishable from no test. It
now holds exactly, and viewport constants round outward on the principle that
outward costs a hundredth of a unit of empty space and inward removes ink.

**An asset is a brand surface and no copy guard can see it.** The business
brand served Zane's favicon and apple-touch icon, installed as an app called
Zane, and unfurled every shared link as a card reading ZANE BUSINESS on navy,
under alt text describing a Vidimus wordmark on sand. Three of the four icon
links were hardcoded; the fourth was substituted and both brands pointed it at
the same file, which is why it looked handled. Every copy sweep passed
throughout, because there is no brand name in a PNG. The guard is now on the
rendered markup.

**A measurement that was an artefact.** The focused list row read
`:focus-visible = false` with a computed `outline-style` of `none`, so a CSS
rule went in to force the ring. A headless page is not the focused document, so
`:focus` matches nothing and every ring measures as absent. With
`Emulation.setFocusEmulationEnabled` the row reports `:focus-visible` true and
`2px solid rgba(15,46,42,0.4)`. The rule was reverted.
`scripts/verify-list-keys.ts` keeps the measurement reproducible.

**A harness that was reproducible on three screens out of five.** `NOW` in
`shoot-app-screens.ts` anchored the mocked records and not the page's own
clock, so the monthly report, which dates itself from `new Date()`, printed a
different day on every run. Nobody knew which captures were stable. The page
clock is now shifted onto the same instant, and `CAPTURE_DATE=YYYY-MM-DD` lets
a comparison span midnight, which this one had to. Shifted rather than frozen,
because a frozen `Date.now()` is a hazard around anything waiting for time to
pass. The first attempt proxied `Date` and assigned `Shifted.now`, which a
Proxy writes through to the target, so `Date.now` called itself and every
screen rendered the error boundary.

**Twenty-four uncaught exceptions in a green run.** `scrollIntoView` does not
exist in jsdom, and throwing inside a document keydown listener is unhandled
rather than a failed scroll. Vitest reported them beside a passing suite.

**An exemption that outlived its reason.** Gate 2.1 passed whenever every
finding was `target-size`, because Lighthouse does not score that rule. The
count sat at 65 across three merges and failed nothing, which is what an
allowance does: it converts a debt into a number nobody reads. The findings
are fixed and the allowance is removed, so any finding fails now.

**A diagnosis I recorded and had to withdraw.** I reported that `gate.ts` could
report PASS on a failing test run. It cannot: `execFileSync` throws on a
non-zero exit, so the verdict comes from the exit code and the regex only picks
the label. Confirmed by planting a failing test and reading the exit code.

---

## Verification matrix

| Claim | How it was checked | Result |
|---|---|---|
| Legal brand not regressed | Five app screens and two homepage widths, against the committed baseline, byte-compared | 7 of 7 identical |
| The one change the gate caught | Same comparison against the pre-worker-B baseline | 4 of 5 identical; approvals differed by the keyboard hint, since accepted and re-baselined |
| That comparison is live, not vacuous | One byte of a baseline capture flipped, gate re-run | gate 5 failed and named `dashboard.webp` |
| Legal icon markup unchanged | Rendered `<link>` tags compared against `git show HEAD:client/index.html` | byte-identical |
| Business brand is Vidimus end to end | Live `<html class>`, `<title>`, icons, OG tag and `/api/health` on the business host | `theme-vidimus`, Vidimus title, `/brand/*` assets, `brand.id: business` |
| No cross-brand name rendered | Gate 3, 14 rendered pages both brands | clean |
| No forbidden claim | Gate 4, per sentence with a negation guard, 12 pages × 17 claims | clean |
| Dark mode reaches the body | `scripts/verify-dark.ts`, computed values in a browser | 8 of 8 moved on both brands |
| The app's mark is the brand asset | Component's baked outline and viewBox compared to the generator's emitted SVG, as strings | identical, character for character |
| Kerning is the word's own rhythm | Closest approach measured off the filled outline against the i-to-d neck | 6.13 on all three flourishes |
| j and k move a visible cursor | `scripts/verify-list-keys.ts` with focus emulation, in a browser | focus moves, ring computes `2px solid`, typing and chords unaffected |
| Skeletons announce once | Rendered `role="status"`, blocks `aria-hidden` | one sentence, 12 hidden blocks |
| Reduced motion | Emulated in a browser | shimmer becomes a flat fill, `animation: none` |
| Deployed commit matches | `/api/health` on both hosts | `e0fcd59` on both, equal to `HEAD` |
| Pointer targets at least 24x24 | `scripts/audit-a11y.ts` on four pages, both brands | 65 findings to **0**; gate 2.1 now fails on any finding |
| Email works | `/api/health` | **blocked**, `configured: false`, `missing: ["RESEND_API_KEY"]` |
| Live signed-in run | not attempted | **blocked**, no demo credentials |

---

## Running any of it again

```bash
npm run test:run                                  # 411 tests
npx tsx scripts/verify-themes.ts                  # computed theme values, both brands
npx tsx scripts/verify-dark.ts                    # does the dark scope reach the body
npx tsx scripts/verify-list-keys.ts               # j/k and the focus ring, in a browser
npx tsx scripts/measure-vidimus-kerning.ts        # re-measures the shipped wordmarks
npx tsx scripts/make-vidimus-assets.ts            # regenerates every brand asset
CAPTURE_DATE=2027-01-01 npx tsx scripts/shoot-app-screens.ts   # reproducible captures
A11Y_FULL=1 npx tsx scripts/audit-a11y.ts         # every finding, not the first six
npx tsx scripts/gate.ts                           # all six gates
```

The last three need a build and `scripts/serve-built.ts` listening; the gate's
own header says how.
