// Monthly legal report export for the Portfolio surface.
//
// A dated, month-titled report (for example "July 2026 Legal Report") built
// the same way as the board pack: a light print window the user saves as PDF.
//
// Every figure comes from shared/monthlyReport.ts, which filters the existing
// portfolio, documents and approvals payloads that already drive the dashboard
// and the Portfolio page. Nothing is recomputed or newly derived here. That
// module is shared with the scheduled email send, so the report a person
// exports and the report that arrives in an inbox cannot carry different
// numbers. This file is only the print markup.

import {
  buildMonthlyReportModel,
  dmy,
  esc,
  money,
  roleLabel,
  titleCase,
  type MonthlyReportModel,
  type ReportSection,
} from "../../../shared/monthlyReport";
import { FIGURES } from "../../../shared/figures";
import type { getPortfolio, ApprovalListItem } from "./api";
import type { UploadedDocument } from "./types";
import { brand } from "./brand";
import { BRANDS } from "../../../shared/brand";
import type { PackageId } from "../../../shared/brand";

type PortfolioData = NonNullable<Awaited<ReturnType<typeof getPortfolio>>>;

export function exportMonthlyReport(opts: {
  companyName: string;
  data: PortfolioData;
  documents: UploadedDocument[];
  approvals: ApprovalListItem[];
  now?: Date;
  /**
   * The package this company holds, which sets the report's title and the
   * order of its sections. Optional so a caller that has not loaded the
   * company yet still produces the full report rather than none.
   */
  package?: PackageId;
}): void {
  const model = buildMonthlyReportModel({
    companyName: opts.companyName,
    portfolio: opts.data,
    documents: opts.documents,
    approvals: opts.approvals,
    // On demand, the report is month-to-date: the user asked for it now.
    asOf: opts.now ?? new Date(),
    // The brand the page was served as, not a hardcoded name: a report
    // exported from the business host must not arrive headed with the other
    // brand. Read from the server-injected brand, never from the hostname.
    brandName: brand().name,
    brandId: brand().id,
    ...(opts.package ? { package: opts.package } : {}),
  });

  const html = renderPrintableReport(model, window.location.origin);

  const w = window.open("", "_blank");
  if (!w) {
    alert("Please allow pop-ups to generate the monthly report.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

/**
 * @param origin  Absolute origin for the webfont URL. The export is written
 *                into a blank window, so a relative URL resolves against
 *                about:blank and silently falls back.
 */
function renderPrintableReport(model: MonthlyReportModel, origin: string): string {
  // Exports open with none of the application's CSS, so they carry literal
  // values. The values come from the brand, which is where they are allowed.
  const C = BRANDS[model.brandId].email;
  const stat = (label: string, value: string, accent = C.ink) =>
    `<div class="stat"><div class="stat-v" style="color:${accent}">${esc(value)}</div><div class="stat-l">${esc(label)}</div></div>`;

  const escalationRows = model.escalations.length
    ? model.escalations
        .map((e) => {
          const who = e.decidedByName ? ` by ${e.decidedByName}` : "";
          return `<tr>
            <td>${esc(e.contract)}</td>
            <td>${e.clause ? titleCase(e.clause) : "<span class=\"muted\">-</span>"}</td>
            <td>${roleLabel(e.routedToRole)}</td>
            <td><span class="dot" style="background:${e.statusAccent}"></span>${esc(e.statusLabel)}${esc(who)}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="4" class="muted">No escalations were raised in ${esc(model.monthLabel)}.</td></tr>`;

  const renewalRows = model.renewals.length
    ? model.renewals
        .map(
          (r) =>
            `<tr><td>${esc(r.contract)}</td><td>${titleCase(r.type ?? "")}</td><td>${esc(dmy(r.renewalDate))}</td><td class="num">${r.contractValue ? money(r.contractValue) : "-"}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="muted">No contract renewals fall due in the next quarter.</td></tr>`;

  const counterpartyRows = model.counterparties.length
    ? model.counterparties
        .map(
          (cp) =>
            `<tr><td>${esc(cp.name)}</td><td class="num">${cp.red}</td><td class="num">${cp.amber}</td><td class="num">${money(cp.value)}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="muted">No counterparties currently deviating from your standard terms.</td></tr>`;

  /**
   * The body sections, by id, rendered in the order the model gives.
   *
   * Keyed rather than listed because the order is the package's to choose, and
   * it is chosen once in shared/monthlyReport.ts. This renderer and the email
   * renderer previously each wrote the sequence out longhand, which meant
   * changing the order meant remembering to change it twice.
   */
  const SECTIONS: Record<ReportSection, string> = {
    escalations: `<h2>Escalations raised and their status</h2>
  <table>
    <thead><tr><th>Contract</th><th>Clause</th><th>Routed to</th><th>Status</th></tr></thead>
    <tbody>${escalationRows}</tbody>
  </table>`,
    renewals: `<h2>Renewals due next quarter (next 90 days)</h2>
  <table>
    <thead><tr><th>Contract</th><th>Type</th><th>Renewal date</th><th class="num">Value</th></tr></thead>
    <tbody>${renewalRows}</tbody>
  </table>`,
    counterparties: `<h2>Counterparties deviating from standard terms</h2>
  <table>
    <thead><tr><th>Counterparty</th><th class="num">Red</th><th class="num">Amber</th><th class="num">Value</th></tr></thead>
    <tbody>${counterpartyRows}</tbody>
  </table>`,
  };

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(model.reportTitle)}</title>
<style>
  /* Source Serif 4, self-hosted. */
  @font-face {
    font-family: 'Source Serif 4';
    src: url('${origin}/fonts/SourceSerif4-Variable.woff2') format('woff2-variations');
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
  .defs { margin: 10px 0 0; font-size: 10.5px; color: ${C.muted}; line-height: 1.55; }
  .defs strong { color: ${C.text}; font-weight: 600; }
  footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid ${C.rule}; font-size: 11px; color: ${C.faint}; }
</style></head>
<body><div class="wrap">
  <header>
    <div class="brand">${esc(model.brandLine)}</div>
    <h1>${esc(model.reportTitle)}</h1>
    <div class="sub">${esc(model.companyName)} · Generated ${esc(model.generatedLabel)}</div>
  </header>

  <h2>The month at a glance</h2>
  <div class="stats">
    ${stat(`Contracts reviewed in ${esc(model.monthLabel)}`, String(model.reviewedCount))}
    ${stat(FIGURES.valueAtRisk.label, money(model.figures.valueAtRisk.value), model.figures.valueAtRisk.value > 0 ? "${C.red}" : "${C.green}")}
    ${stat(FIGURES.concessions.label, money(model.figures.concessions.value), model.figures.concessions.value > 0 ? "${C.amber}" : "${C.green}")}
    ${stat("Escalations raised this month", String(model.escalationsRaised), model.escalationsRaised > 0 ? "${C.amber}" : "${C.green}")}
    ${stat("Renewals due next quarter", String(model.renewalsDueCount))}
  </div>
  <p class="defs">
    <strong>${esc(FIGURES.valueAtRisk.label)}:</strong> ${esc(FIGURES.valueAtRisk.definition)}<br/>
    <strong>${esc(FIGURES.concessions.label)}:</strong> ${esc(FIGURES.concessions.definition)}
  </p>

  ${model.sections.map((s) => SECTIONS[s]).join("\n\n  ")}

  <footer>Generated by ${esc(model.brandName)} on ${esc(model.generatedLabel)}. Every figure is drawn from the live portfolio data shown in the dashboard at time of export. For internal use.</footer>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
}
