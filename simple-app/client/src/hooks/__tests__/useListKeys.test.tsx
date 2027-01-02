/**
 * What j and k do, and more importantly what they refuse to do.
 *
 * The interesting half of a document-level key listener is everything it has
 * to keep its hands off: a "j" typed into a search box is a letter, Cmd+K
 * belongs to the browser, and an arrow key nobody consumed still has to scroll
 * the page. Those are the cases that turn a shortcut into a bug report about
 * something else entirely, so they are tested first.
 */

import fs from "fs";
import path from "path";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import { useListKeys, type ListKeysOptions } from "../useListKeys";

afterEach(cleanup);

function List({ opts, withInput = false }: { opts?: ListKeysOptions; withInput?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useListKeys(ref, opts);
  return (
    <div ref={ref}>
      {withInput && <input data-testid="search" />}
      <a href="#a" data-list-item data-testid="r0">one</a>
      <a href="#b" data-list-item data-testid="r1">two</a>
      <a href="#c" data-list-item data-testid="r2">three</a>
      <a href="#d" data-testid="not-an-item">unmarked</a>
    </div>
  );
}

/** The key as the document sees it, which is where the hook listens. */
const press = (key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document, { key, bubbles: true, ...init });

const focused = () => (document.activeElement as HTMLElement)?.dataset.testid;

describe("moving", () => {
  it("enters at the top on j and at the bottom on k", () => {
    const { unmount } = render(<List />);
    press("j");
    expect(focused()).toBe("r0");
    unmount();
    cleanup();
    render(<List />);
    (document.activeElement as HTMLElement)?.blur();
    press("k");
    expect(focused()).toBe("r2");
  });

  it("steps down and back up", () => {
    render(<List />);
    press("j");
    press("j");
    expect(focused()).toBe("r1");
    press("k");
    expect(focused()).toBe("r0");
  });

  it("answers the arrow keys as well", () => {
    render(<List />);
    press("ArrowDown");
    press("ArrowDown");
    expect(focused()).toBe("r1");
    press("ArrowUp");
    expect(focused()).toBe("r0");
  });

  it("clamps rather than wrapping", () => {
    // Wrapping past the end looks like the list jumped back to the top on its
    // own, and nothing on screen says otherwise.
    render(<List />);
    for (let i = 0; i < 9; i++) press("j");
    expect(focused()).toBe("r2");
    for (let i = 0; i < 9; i++) press("k");
    expect(focused()).toBe("r0");
  });

  it("only visits marked items", () => {
    // The fourth link has no data-list-item, so it is in the container and not
    // in the list. Otherwise every incidental link in a row joins the cursor.
    render(<List />);
    for (let i = 0; i < 5; i++) press("j");
    expect(focused()).toBe("r2");
    expect(focused()).not.toBe("not-an-item");
  });

  it("hands the page back on Escape", () => {
    render(<List />);
    press("j");
    expect(focused()).toBe("r0");
    press("Escape");
    expect(focused()).toBeUndefined();
  });
});

describe("keeping out of the way", () => {
  it("leaves a letter alone while someone is typing", () => {
    render(<List withInput />);
    const input = document.querySelector("input")!;
    input.focus();
    press("j");
    expect(document.activeElement).toBe(input);
  });

  it("leaves contenteditable alone too", () => {
    render(<List />);
    const box = document.createElement("div");
    box.contentEditable = "true";
    // Two jsdom gaps to paper over, neither of them the hook's problem: it
    // derives neither focusability nor isContentEditable from the attribute,
    // so a bare contenteditable div never becomes activeElement and the test
    // would pass while proving nothing.
    box.tabIndex = 0;
    Object.defineProperty(box, "isContentEditable", { value: true });
    document.body.appendChild(box);
    box.focus();
    expect(document.activeElement, "jsdom did not focus the editable").toBe(box);
    press("j");
    expect(document.activeElement).toBe(box);
    box.remove();
  });

  it("leaves chords to the browser and the operating system", () => {
    for (const mod of ["metaKey", "ctrlKey", "altKey"] as const) {
      cleanup();
      render(<List />);
      press("j", { [mod]: true });
      expect(focused(), `${mod}+j was consumed`).toBeUndefined();
    }
  });

  it("does not swallow an arrow key it did not use", () => {
    // At the bottom of the list, ArrowDown is the page's to scroll with.
    render(<List />);
    for (let i = 0; i < 5; i++) press("j");
    expect(focused()).toBe("r2");
    const e = new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true, bubbles: true });
    document.dispatchEvent(e);
    expect(e.defaultPrevented, "the page can no longer scroll past the list").toBe(false);
  });

  it("does nothing at all when disabled", () => {
    render(<List opts={{ enabled: false }} />);
    press("j");
    expect(focused()).toBeUndefined();
  });

  it("stops listening once unmounted", () => {
    const spy = vi.spyOn(document, "removeEventListener");
    render(<List />).unmount();
    expect(spy).toHaveBeenCalledWith("keydown", expect.any(Function));
    spy.mockRestore();
  });
});

describe("the cursor has to be visible", () => {
  /**
   * The hook moves focus and nothing else, so the focus ring *is* the cursor:
   * if it does not show, j and k look like they do nothing.
   *
   * The ring comes from the app's existing `:focus-visible` rule, which
   * covers `a, button, input, select, textarea, [tabindex]`. A row therefore
   * has to be one of those. Nothing here needs a rule of its own, which was
   * checked the hard way: a `[data-list-item]:focus` rule was added on a
   * measurement showing no ring, and the measurement was wrong. Headless
   * Chrome does not make the page the focused document, so `:focus` matched
   * nothing and every ring read as absent. With
   * `Emulation.setFocusEmulationEnabled` the focused row reports
   * `:focus-visible` true and a computed `2px solid rgba(15,46,42,0.4)`,
   * after a keypress and after a mouse click followed by one.
   *
   * What is worth holding down is the other half: a row that cannot take
   * focus. `.focus()` on a plain div does nothing, so the cursor silently
   * stops moving rather than failing, which is the hardest kind of broken to
   * notice.
   */
  const css = fs.readFileSync(path.resolve(import.meta.dirname, "../../index.css"), "utf8");

  it("has a focus ring rule that covers what rows are made of", () => {
    const rule = /:is\(([^)]*)\):focus-visible/.exec(css)?.[1] ?? "";
    expect(rule, "no focus-visible rule to carry the cursor").not.toBe("");
    // Approvals rows are links; dashboard rows are divs carrying tabindex.
    expect(rule).toContain("a");
    expect(rule).toContain("[tabindex]");
  });

  it("cannot move to a row that is not focusable", () => {
    function Unfocusable() {
      const ref = useRef<HTMLDivElement>(null);
      useListKeys(ref);
      return (
        <div ref={ref}>
          {/* No href, no tabindex: marked as an item but unable to hold focus. */}
          <div data-list-item data-testid="dead">one</div>
        </div>
      );
    }
    render(<Unfocusable />);
    press("j");
    expect(
      focused(),
      "a row took the cursor without being focusable, so the ring is invisible",
    ).toBeUndefined();
  });
});

describe("following the list rather than remembering a place in it", () => {
  it("re-reads position from focus, so a refetch under the cursor is harmless", () => {
    /**
     * The index is never stored. These lists refetch on an interval, and a
     * remembered index survives a reorder as a cursor pointing at the wrong
     * row; asking "where is focus now" cannot.
     */
    const { rerender } = render(<List />);
    press("j");
    press("j");
    expect(focused()).toBe("r1");
    rerender(<List />);
    press("j");
    expect(focused()).toBe("r2");
  });
});
