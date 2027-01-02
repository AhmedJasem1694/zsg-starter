# The legal brand's baseline

What the legal brand is supposed to look like. Gate 5 in `scripts/gate.ts`
captures the same screens and compares them byte for byte, and any difference
fails the gate.

| | |
|---|---|
| `home/` | `legal-375.png`, `legal-1440.png`, from `scripts/shoot-brands.ts` |
| `legal-app/` | five app screens, from `scripts/shoot-app-screens.ts` |
| `capture-date` | the day the captures were taken |

Only `legal-*` files are compared. The business brand has no baseline on
purpose: it is the brand being changed, and a baseline for it would have to be
updated in the same commit as every change to it, which is a baseline that
proves nothing.

## `capture-date` is load-bearing

The app screens derive every date they print from the capture harness's clock,
which is anchored to the current day unless told otherwise. A baseline taken on
one day and a capture taken on the next therefore differ on every screen that
shows a date, and the diff reads as a regression in whatever was being tested.
That has happened twice.

So the day is recorded here, and gate 5 passes it back to the harness through
`CAPTURE_DATE` when it takes its own captures. Nothing else needs to know.

## Updating it

Only when the legal brand is *meant* to have changed, and then in the same
commit as the change, with the reason in the commit message. A baseline updated
to make a gate go green is not a baseline.

```bash
npm run build
DIST="$PWD/dist/public" BUSINESS_HOST=business.localhost PORT=3123 \
  npx tsx scripts/serve-built.ts &

DATE=$(date -u +%F)
echo "$DATE" > test/baseline/capture-date
CAPTURE_DATE=$DATE HOST=localhost PORT=3123 OUT=test/baseline/legal-app \
  npx tsx scripts/shoot-app-screens.ts
BUSINESS_HOST=business.localhost PORT=3123 OUT=/tmp/brand-shots \
  npx tsx scripts/shoot-brands.ts
cp /tmp/brand-shots/legal-*.png test/baseline/home/
```

Then run `npx tsx scripts/gate.ts` and check gate 5 passes before committing,
because a baseline that does not match the build it was taken from is worse
than none.
