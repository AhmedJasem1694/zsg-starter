/**
 * Does the list cursor actually work in a browser?
 *
 * The same reasoning as verify-themes.ts and verify-dark.ts: a passing unit
 * test says the hook moves `document.activeElement`, and says nothing about
 * whether a reader can see where the cursor is. jsdom has no cascade and no
 * focus ring, so the one thing that makes j and k usable is exactly the thing
 * it cannot check.
 *
 * ── The trap this exists to record ────────────────────────────────────────
 *
 * A headless page is not the focused document. `document.activeElement` is
 * set, and `:focus` matches nothing, so every focus ring measures as absent
 * and every ring-related conclusion drawn from it is wrong. That cost a CSS
 * rule here, added to fix a ring that was never broken.
 * `Emulation.setFocusEmulationEnabled` is the fix, and it has to be on before
 * anything is measured.
 *
 * Run it against a build:
 *
 *   DIST="$PWD/dist/public" BUSINESS_HOST=business.localhost PORT=3123 \
 *     npx tsx scripts/serve-built.ts &
 *   npx tsx scripts/verify-list-keys.ts
 */

import fs from "fs";
import path from "path";
import { launchChrome, sleep } from "./lib/cdp";

const PORT = Number(process.env.PORT ?? 3123);
const HOST = process.env.HOST ?? "business.localhost";
const OUT = process.env.OUT ?? "/tmp/list-keys-proof";

/** Enough of the approvals payload to render three pending rows. */
const approvals = {
  approvals: [
    { id: "a1", documentName: "Nexus MSA", counterpartyName: "Nexus Solutions", contractValue: 240000, currency: "GBP", clauseCategory: "liability_cap", reason: "Liability cap above the board threshold", routedToRole: "CFO", status: "PENDING" },
    { id: "a2", documentName: "Harlow SaaS", counterpartyName: "Harlow Data", contractValue: 58000, currency: "GBP", clauseCategory: "indemnity", reason: "Uncapped indemnity", routedToRole: "GC", status: "PENDING" },
    { id: "a3", documentName: "Ardent DPA", counterpartyName: "Ardent Group", contractValue: 0, currency: "GBP", clauseCategory: null, reason: "Data processing terms", routedToRole: "LEGAL", status: "PENDING" },
  ],
  emailStatus: { configured: true, transport: "resend", missing: [] },
};

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const session = await launchChrome(9851, 1200, 820);
  const { cdp } = session;
  /** Held open until released, so the loading state is a state and not a flash. */
  let hold = true;
  try {
    await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "*/api/*", requestStage: "Request" }] });
    const ws = (cdp as unknown as { ws: { on: (e: string, f: (b: Buffer) => void) => void } }).ws;
    ws.on("message", (raw: Buffer) => {
      const m = JSON.parse(raw.toString()) as { method?: string; params?: { requestId: string; request: { url: string } } };
      if (m.method !== "Fetch.requestPaused" || !m.params) return;
      const u = new URL(m.params.request.url).pathname;
      const payload = u === "/api/approvals" ? approvals : u === "/api/auth/me" ? { id: "u1", email: "demo@example.com", name: "Demo" } : {};
      // A held request whose page has navigated away has a dead interception
      // id, and fulfilling it throws. That is the harness's problem, not the
      // page's, so it is swallowed rather than allowed to end the run.
      const send = () =>
        void cdp
          .send("Fetch.fulfillRequest", {
            requestId: m.params!.requestId,
            responseCode: 200,
            responseHeaders: [{ name: "content-type", value: "application/json" }],
            body: Buffer.from(JSON.stringify(payload)).toString("base64"),
          })
          .catch(() => {});
      if (u === "/api/approvals" && hold) setTimeout(send, 6000);
      else send();
    });
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 820, deviceScaleFactor: 2, mobile: false });
    // Without this the page is never the focused document, so :focus matches
    // nothing and every focus-ring measurement is an artefact of the harness.
    await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });

    const shot = async (file: string) => {
      const r = await cdp.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(OUT, file), Buffer.from(r.data, "base64"));
      console.log("  wrote", file);
    };
    const evalJs = async <T,>(expr: string): Promise<T> => {
      const r = await cdp.send<{ result: { value: T } }>("Runtime.evaluate", { expression: expr, returnByValue: true });
      return r.result.value;
    };

    // 1. The skeleton, shimmering.
    await cdp.send("Page.navigate", { url: `http://${HOST}:${PORT}/app/legal/approvals` });
    await sleep(2200);
    console.log("skeleton, normal motion:");
    console.log("   role=status present:", await evalJs<boolean>(`!!document.querySelector('[role="status"][aria-busy="true"]')`));
    console.log("   blocks:", await evalJs<number>(`document.querySelectorAll('.skeleton').length`));
    console.log("   announced:", JSON.stringify(await evalJs<string>(`document.querySelector('[role="status"]')?.textContent || ""`)));
    console.log("   background is a gradient:", await evalJs<boolean>(
      `(getComputedStyle(document.querySelector('.skeleton')).backgroundImage || "").includes("gradient")`));
    await shot("1-skeleton.png");

    // 2. The same, with reduced motion: flat, not a frozen smear.
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await cdp.send("Page.navigate", { url: `http://${HOST}:${PORT}/app/legal/approvals` });
    await sleep(2200);
    console.log("skeleton, reduced motion:");
    console.log("   animation:", JSON.stringify(await evalJs<string>(
      `getComputedStyle(document.querySelector('.skeleton')).animationName`)));
    console.log("   background is a gradient:", await evalJs<boolean>(
      `(getComputedStyle(document.querySelector('.skeleton')).backgroundImage || "").includes("gradient")`));
    await shot("2-skeleton-reduced.png");

    // 3. Let it resolve, then drive the keyboard.
    hold = false;
    await cdp.send("Emulation.setEmulatedMedia", { features: [] });
    await cdp.send("Page.navigate", { url: `http://${HOST}:${PORT}/app/legal/approvals` });
    await sleep(2600);
    console.log("loaded:");
    console.log("   rows:", await evalJs<number>(`document.querySelectorAll('[data-list-item]').length`));
    console.log("   hint visible:", await evalJs<boolean>(`!!document.querySelector('.kbd')`));

    const press = (key: string) =>
      evalJs<string>(`(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true }));
        const a = document.activeElement;
        if (!a || a === document.body) return "BODY (nothing focused)";
        const tag = a.tagName.toLowerCase();
        if (tag === "input") return "INPUT#" + a.id;
        const row = a.closest("[data-list-item]");
        if (!row) return tag + " (not a row)";
        return "ROW: " + (row.innerText || "").split("\\n")[0].trim();
      })()`);
    console.log("   j ->", await press("j"));
    console.log("   j ->", await press("j"));
    await shot("3-focus-second-row.png");
    console.log("   k ->", await press("k"));
    // The whole design rests on the existing ring being shown. A programmatic
    // .focus() does not always satisfy :focus-visible, so ask the page.
    console.log("   focus ring:", JSON.stringify(await evalJs<string>(`(() => {
      const a = document.activeElement;
      if (!a) return "nothing focused";
      const cs = getComputedStyle(a);
      const onRow = getComputedStyle(a).getPropertyValue("--accent-ink-rgb");
      // Same block sets border-radius: inherit, so it says whether the rule
      // applied at all or only the outline declaration failed.
      const probe = document.createElement("style");
      probe.textContent = "[data-list-item]:focus{outline-color:rgb(1,2,3)!important}";
      document.head.appendChild(probe);
      const forced = getComputedStyle(a).outlineColor;
      probe.remove();
      return "hasFocus=" + document.hasFocus()
        + " | :focus=" + a.matches(":focus")
        + " | focus-visible=" + a.matches(":focus-visible")
        + " | outline=" + cs.outlineWidth + " " + cs.outlineStyle
        + " | --accent-ink-rgb=" + JSON.stringify(onRow.trim())
        + " | has data-list-item=" + a.hasAttribute("data-list-item")
        + " | inside .theme-light=" + !!a.closest(".theme-light")
        + " | outlineColor=" + cs.outlineColor
        + " | borderRadius=" + cs.borderTopLeftRadius
        + " | forcedColorApplies=" + (forced === "rgb(1, 2, 3)");
    })()`)));
    // The case that would justify styling :focus instead: a reader who clicks
    // a row with the mouse and then presses j. If Chrome keeps the ring off
    // after that, the cursor is invisible for the commonest way into a list.
    await evalJs(`(() => {
      const r = document.querySelectorAll("[data-list-item]")[0];
      const at = r.getBoundingClientRect();
      for (const type of ["mousedown", "mouseup", "click"]) {
        r.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true,
          clientX: at.left + 8, clientY: at.top + 8, view: window }));
      }
      r.focus();
    })()`);
    console.log("   after a mouse click ->", JSON.stringify(await evalJs<string>(`(() => {
      const a = document.activeElement;
      return ":focus-visible=" + a.matches(":focus-visible")
        + " outline=" + getComputedStyle(a).outlineStyle;
    })()`)));
    await press("j");
    console.log("   then j ->", JSON.stringify(await evalJs<string>(`(() => {
      const a = document.activeElement;
      return ":focus-visible=" + a.matches(":focus-visible")
        + " outline=" + getComputedStyle(a).outlineStyle;
    })()`)));
    console.log("   Escape ->", await press("Escape"));
    // Typing must be left alone.
    await evalJs(`(() => { const i = document.createElement('input'); i.id='probe'; document.body.appendChild(i); i.focus(); })()`);
    console.log("   j while typing ->", await press("j"));
  } finally {
    session.stop();
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
