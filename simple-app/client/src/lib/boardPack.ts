// Board pack export for the Portfolio surface.
//
// Builds a clean, light-themed one-page risk summary from the data already shown
// on the Portfolio page (plus the existing timings endpoint for upcoming
// renewals) and opens it in a print window so a head of legal can Save as PDF and
// hand it to their board. It does not recompute anything: every figure comes
// straight from the portfolio/timings payloads.

import type { getPortfolio, getTimings } from "./api";
import { brand } from "./brand";
import { FIGURES } from "../../../shared/figures";

type PortfolioData = NonNullable<Awaited<ReturnType<typeof getPortfolio>>>;
type TimingsData = Awaited<ReturnType<typeof getTimings>>;

const money = (v: number): string => {
  if (!isFinite(v) || v <= 0) return "£0";
  return "£" + Math.round(v).toLocaleString("en-GB");
};

const esc = (s: string): string =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const titleCase = (s: string): string =>
  esc(String(s ?? "").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));

export function exportBoardPack(opts: {
  companyName: string;
  data: PortfolioData;
  timings: TimingsData | null;
  dateLabel: string;
}): void {
  const { companyName, data, timings, dateLabel } = opts;
  // The brand the page was served as. A board pack exported from the
  // business host headed with the legal brand is the first thing a reader
  // would notice and the last thing they would trust.
  const brandName = brand().name;
  // Same as the printable report: no stylesheet travels with the export.
  const C = brand().email;
  /**
   * Defaulted for a payload cached before these shipped. Zeroes read as
   * "nothing to report", which is right for a stale response.
   */
  const figures = data.figures ?? {
    valueAtRisk: { value: data.valueAtRisk.RED, contracts: 0, clauses: 0 },
    concessions: { value: 0, contracts: 0, clauses: 0 },
    totalReviewed: { value: 0, contracts: 0, clauses: 0 },
  };

  const amberClauseCount = data.byContractType.reduce((a, t) => a + (t.amber || 0), 0);
  const deviating = data.byCounterparty.filter((cp) => cp.red > 0);

  const stat = (label: string, value: string, accent = C.ink) =>
    `<div class="stat"><div class="stat-v" style="color:${accent}">${esc(value)}</div><div class="stat-l">${esc(label)}</div></div>`;

  const exposureRow = (label: string, value: number, accent: string) =>
    `<tr><td><span class="dot" style="background:${accent}"></span>${esc(label)}</td><td class="num">${money(value)}</td></tr>`;

  const counterpartyRows = deviating.length
    ? deviating
        .map(
          (cp) =>
            `<tr><td>${esc(cp.name)}</td><td class="num">${cp.red}</td><td class="num">${cp.amber}</td><td class="num">${money(cp.value)}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="muted">No counterparties currently deviating from your standard terms.</td></tr>`;

  const clauseRows = data.topRedCategories.length
    ? data.topRedCategories
        .map((c) => `<tr><td>${titleCase(c.category)}</td><td class="num">${c.count}</td><td class="num">${c.pct}%</td></tr>`)
        .join("")
    : `<tr><td colspan="3" class="muted">No clause types are repeatedly flagging red.</td></tr>`;

  const contractTypeRows = data.byContractType.length
    ? data.byContractType
        .map((t) => `<tr><td>${titleCase(t.type)}</td><td class="num">${t.red}</td><td class="num">${t.amber}</td><td class="num">${t.total}</td></tr>`)
        .join("")
    : `<tr><td colspan="4" class="muted">No contract-type breakdown available.</td></tr>`;

  const renewalItems = (timings?.flagged ?? []).slice(0, 12);
  const renewalsSection = renewalItems.length
    ? `<h2>Upcoming renewals and key dates</h2>
       <table>
         <thead><tr><th>Contract</th><th>Type</th><th>Obligation</th><th>Status</th></tr></thead>
         <tbody>${renewalItems
           .map(
             (f) =>
               `<tr><td>${esc(f.contractName)}</td><td>${titleCase(f.contractType)}</td><td>${titleCase(f.clauseCategory)}</td><td>${esc(f.ragStatus)}</td></tr>`,
           )
           .join("")}</tbody>
       </table>`
    : `<h2>Upcoming renewals and key dates</h2><p class="muted">No upcoming renewal or notice-period obligations are currently flagged.</p>`;

  const insightSection = data.insight
    ? `<div class="note"><div class="note-h">Head of legal note</div><p>${esc(data.insight)}</p></div>`
    : "";

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(companyName)} Board Risk Pack</title>
<style>
  /* Source Serif 4, self-hosted. The export is written into a blank window, so
     the URL must be absolute or it resolves against about:blank and silently
     falls back. */
  @font-face {
    font-family: 'Source Serif 4';
    src: url('${window.location.origin}/fonts/SourceSerif4-Variable.woff2') format('woff2-variations');
    font-weight: 200 900;
    font-style: normal;
    font-display: swap;
  }

  @page { margin: 18mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: ${C.ink}; margin: 0; line-height: 1.5; }
  .wrap { max-width: 760px; margin: 0 auto; padding: 8px 0 40px; }
  header { border-bottom: 2px solid ${C.accent}; padding-bottom: 14px; margin-bottom: 22px; }
  .brand { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: ${C.accent}; font-weight: 700; }
  h1 { font-family: 'Source Serif 4', Georgia, serif; font-size: 24px; margin: 6px 0 2px; font-weight: 600; letter-spacing: -0.01em; }
  .sub { color: ${C.muted}; font-size: 13px; }
  h2 { font-family: 'Source Serif 4', Georgia, serif; font-size: 15px; text-transform: none; letter-spacing: 0; color: ${C.text}; margin: 26px 0 10px; font-weight: 600; }
  .stats { display: flex; flex-wrap: wrap; gap: 14px; }
  .stat { flex: 1; min-width: 130px; border: 1px solid ${C.rule}; border-radius: 10px; padding: 12px 14px; }
  .stat-v { font-size: 20px; font-weight: 700; }
  .stat-l { font-size: 11px; color: ${C.muted}; margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: ${C.faint}; border-bottom: 1px solid ${C.rule}; padding: 7px 8px; font-weight: 600; }
  td { padding: 8px; border-bottom: 1px solid ${C.rule}; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  td.muted, .muted { color: ${C.faint}; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 8px; vertical-align: middle; }
  .note { margin-top: 26px; border: 1px solid ${C.greenSurface}; background: ${C.paper}; border-radius: 10px; padding: 14px 16px; }
  .note-h { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: ${C.accent}; font-weight: 700; margin-bottom: 5px; }
  .note p { margin: 0; font-size: 13px; color: ${C.text}; }
  .defs { margin: 10px 0 18px; font-size: 10.5px; color: ${C.muted}; line-height: 1.55; }
  .defs strong { color: ${C.text}; font-weight: 600; }
  footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid ${C.rule}; font-size: 11px; color: ${C.faint}; }
</style></head>
<body><div class="wrap">
  <header>
    <div class="brand">${esc(brandName)} · Board Risk Pack</div>
    <h1>${esc(companyName)}</h1>
    <div class="sub">Contract portfolio risk summary · ${esc(dateLabel)}</div>
  </header>

  <h2>Exposure by RAG band</h2>
  <table><tbody>
    ${exposureRow("Red (do not sign / high risk)", data.valueAtRisk.RED, "${C.red}")}
    ${exposureRow("Amber (negotiate)", data.valueAtRisk.AMBER, "${C.amber}")}
    ${exposureRow("Green (acceptable)", data.valueAtRisk.GREEN, "${C.green}")}
    <tr><td><strong>Total portfolio value</strong></td><td class="num"><strong>${money(data.valueAtRisk.total || data.totalValue)}</strong></td></tr>
  </tbody></table>

  <h2>At a glance</h2>
  <div class="stats">
    ${stat(FIGURES.valueAtRisk.label, money(figures.valueAtRisk.value), figures.valueAtRisk.value > 0 ? "${C.red}" : "${C.green}")}
    ${stat(FIGURES.concessions.label, money(figures.concessions.value), figures.concessions.value > 0 ? "${C.amber}" : "${C.green}")}
    ${stat("Contracts reviewed", String(data.totalDocuments))}
    ${stat("Red clauses", String(data.totalRedResults), "${C.red}")}
    ${stat("Amber clauses", String(amberClauseCount), "${C.amber}")}
    ${stat("Open escalations", String(data.escalationsOpen), data.escalationsOpen > 0 ? "${C.amber}" : "${C.green}")}
  </div>
  <p class="defs">
    <strong>${esc(FIGURES.valueAtRisk.label)}:</strong> ${esc(FIGURES.valueAtRisk.definition)}<br/>
    <strong>${esc(FIGURES.concessions.label)}:</strong> ${esc(FIGURES.concessions.definition)}
  </p>

  <h2>Counterparties deviating from your standard terms</h2>
  <table>
    <thead><tr><th>Counterparty</th><th class="num">Red</th><th class="num">Amber</th><th class="num">Value</th></tr></thead>
    <tbody>${counterpartyRows}</tbody>
  </table>

  <h2>Risk by clause type</h2>
  <table>
    <thead><tr><th>Clause</th><th class="num">Red flags</th><th class="num">Share</th></tr></thead>
    <tbody>${clauseRows}</tbody>
  </table>

  <h2>Risk by contract type</h2>
  <table>
    <thead><tr><th>Contract type</th><th class="num">Red</th><th class="num">Amber</th><th class="num">Total</th></tr></thead>
    <tbody>${contractTypeRows}</tbody>
  </table>

  ${renewalsSection}

  ${insightSection}

  <footer>Generated by ${esc(brandName)} on ${esc(dateLabel)}. Figures reflect the portfolio at time of export. For internal and board use.</footer>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;

  const w = window.open("", "_blank");
  if (!w) {
    alert("Please allow pop-ups to export the board pack.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}
