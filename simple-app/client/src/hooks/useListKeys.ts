/**
 * j and k down a list, the way every tool a reviewer already uses works.
 *
 * ── It moves focus; it does not track a selection ─────────────────────────
 *
 * The obvious implementation keeps a `selected` index in state and paints the
 * row at that index. That is a second cursor living beside the browser's own,
 * and the two disagree the moment anyone uses Tab: you get a highlighted row
 * and a focus ring somewhere else, and Enter acts on the ring rather than on
 * the highlight, which is the one thing nobody expects.
 *
 * So this moves real DOM focus instead, and everything else falls out of that
 * for free. The focus ring is the existing one, Tab and j agree because there
 * is only one cursor, Enter already activates a focused link without this hook
 * knowing anything about what the row does, and a screen reader follows along
 * because focus is what it follows. The cost is that the items have to be
 * focusable, which is a thing they should have been anyway: the dashboard's
 * rows were click-handling `<div>`s that no keyboard could reach at all.
 *
 * ── What it deliberately does not answer ──────────────────────────────────
 *
 * Typing. A key listener on the document will eat a "j" in a search box, and
 * the person typing "jurisdiction" will not file a bug, they will just decide
 * the search is broken. Anything inside a text field, a select, or a
 * contenteditable is left alone, as is any chord with a modifier, because
 * Cmd+K and Ctrl+K belong to the browser and the operating system.
 */

import { useEffect, type RefObject } from "react";

/** Focusable rows. Anything a caller marks, rather than a guess at tag names. */
const ITEM = "[data-list-item]";

/** Where a keystroke means a character rather than a command. */
function isTyping(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export interface ListKeysOptions {
  /** Off while the list is loading or empty, so the keys do nothing rather than something odd. */
  enabled?: boolean;
  /** Overrides the default `[data-list-item]` when a screen has two lists. */
  selector?: string;
}

export function useListKeys(
  containerRef: RefObject<HTMLElement | null>,
  { enabled = true, selector = ITEM }: ListKeysOptions = {},
) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(document.activeElement)) return;

      const container = containerRef.current;
      if (!container) return;

      const step =
        e.key === "j" || e.key === "ArrowDown" ? 1 : e.key === "k" || e.key === "ArrowUp" ? -1 : 0;

      if (step === 0) {
        // Escape hands the page back, so the next Tab starts from the top
        // rather than from wherever in the list the reader stopped.
        if (e.key === "Escape" && container.contains(document.activeElement)) {
          (document.activeElement as HTMLElement).blur();
        }
        return;
      }

      const items = Array.from(container.querySelectorAll<HTMLElement>(selector));
      if (items.length === 0) return;

      // `indexOf` rather than a stored index: the list can reorder or refetch
      // under the cursor, and the answer is always "where is focus now".
      const at = items.indexOf(document.activeElement as HTMLElement);

      // From outside the list, j enters at the top and k at the bottom, which
      // is what the key means rather than what an index arithmetic would give.
      const next = at === -1 ? (step === 1 ? 0 : items.length - 1) : at + step;

      // Clamped, not wrapped. Wrapping past the last row looks like the list
      // jumped back to the start on its own, and there is no scroll cue to say
      // otherwise.
      if (next < 0 || next >= items.length) return;

      // Only now, once this keystroke is definitely ours: an unconsumed arrow
      // key still has to scroll the page.
      e.preventDefault();
      items[next]!.focus();
      // Optional call because jsdom does not implement scrollIntoView, and an
      // exception here is thrown inside a document keydown listener, where it
      // is unhandled rather than merely a failed scroll. It surfaced as 24
      // uncaught exceptions in a test run that still reported green.
      items[next]!.scrollIntoView?.({ block: "nearest" });
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [containerRef, enabled, selector]);
}
