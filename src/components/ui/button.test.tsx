// @vitest-environment happy-dom
import * as React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button, buttonVariants } from "./button";
import { IconButton, type IconButtonProps } from "./icon-button";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("button contract", () => {
  it("uses responsive minimum heights, token radius and no resting elevation", () => {
    for (const variant of [
      "default",
      "destructive",
      "outline",
      "secondary",
      "ghost",
      "link",
    ] as const) {
      const classes = buttonVariants({ variant }).split(" ");
      expect(classes).toContain("rounded-lg");
      expect(classes).toContain("min-h-11");
      expect(classes).toContain("focus-visible:ring-2");
      expect(classes.some((c) => !c.includes(":") && /shadow|ring/.test(c))).toBe(false);
      expect(classes.some((c) => c.startsWith("hover:"))).toBe(true);
      expect(classes.some((c) => c.startsWith("active:"))).toBe(true);
    }
    expect(buttonVariants({ size: "sm" })).toContain("min-h-11 md:min-h-9");
    expect(buttonVariants({ size: "lg" })).toContain("min-h-12 px-6");
    expect(buttonVariants({ size: "icon" })).toContain("min-h-11 w-11 min-w-11");
  });
  it("retains label space and disables repeat clicks while loading", async () => {
    const host = document.createElement("div");
    const root = createRoot(host);
    const click = vi.fn();
    const ref = React.createRef<HTMLButtonElement>();
    try {
      await act(async () =>
        root.render(
          <Button ref={ref} loading onClick={click}>
            Purchase
          </Button>,
        ),
      );
      expect(ref.current?.disabled).toBe(true);
      expect(ref.current?.getAttribute("aria-busy")).toBe("true");
      expect(ref.current?.textContent).toBe("Purchase");
      expect(ref.current?.className).toContain("!text-transparent");
      ref.current?.click();
      expect(click).not.toHaveBeenCalled();
      await act(async () =>
        root.render(
          <Button ref={ref} type="submit">
            Purchase
          </Button>,
        ),
      );
      expect(ref.current?.type).toBe("submit");
      expect(ref.current?.disabled).toBe(false);
    } finally {
      await act(async () => root.unmount());
    }
  });
  it("preserves native default submit behavior and asChild links and refs", async () => {
    expect(renderToStaticMarkup(<Button>Save</Button>)).not.toContain('type="button"');
    const host = document.createElement("div");
    const root = createRoot(host);
    const ref = React.createRef<HTMLButtonElement>();
    const childClick = vi.fn();
    try {
      await act(async () =>
        root.render(
          <Button asChild ref={ref}>
            <a href="/products">Browse</a>
          </Button>,
        ),
      );
      expect(ref.current?.tagName).toBe("A");
      expect(ref.current?.getAttribute("href")).toBe("/products");
      await act(async () =>
        root.render(
          <Button asChild loading>
            <a href="/products" onClick={childClick}>
              Browse
            </a>
          </Button>,
        ),
      );
      host.querySelector("a")?.click();
      expect(childClick).not.toHaveBeenCalled();
      expect(host.querySelector("a")?.getAttribute("aria-disabled")).toBe("true");
    } finally {
      await act(async () => root.unmount());
    }
  });
  it("requires a nonempty icon-button label and exposes toggle state", () => {
    // @ts-expect-error label is required in the public API
    const missing: IconButtonProps = { icon: "heart-linear" };
    expect(missing.icon).toBe("heart-linear");
    expect(() => renderToStaticMarkup(<IconButton label=" " icon="heart-linear" />)).toThrow(
      "non-empty label",
    );
    const html = renderToStaticMarkup(
      <IconButton label="Save product" icon="heart-linear" pressed />,
    );
    expect(html).toContain('aria-label="Save product"');
    expect(html).toContain('title="Save product"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('type="button"');
    expect(html).toContain("!size-5");
  });
});
