// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ProductGrid } from "./ProductGrid";
import type { CatalogProduct } from "@/lib/catalog-api";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => createElement("a", {}, children),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/lib/cart", () => ({ useCart: () => ({ add: vi.fn() }) }));
vi.mock("@/lib/compare", () => ({
  useCompareSelection: () => ({ toggle: vi.fn(), isSelected: () => false }),
}));
vi.mock("@/lib/saved", () => ({
  useSavedSlugs: () => ({ slugs: [], signedIn: false }),
  useToggleSaved: () => ({ mutate: vi.fn(), isPending: false }),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
let host: HTMLDivElement;
const products = Array.from({ length: 6 }, (_, index) => ({
  slug: `fixture-${index}`,
  name: `Fixture ${index}`,
  category: "smartphones",
  imageUrl: `/fixture-${index}.jpg`,
  price: 100,
  rating: 4,
  reviews: 1,
  condition: "New",
})) as CatalogProduct[];
function render(priority: boolean, promoAfter?: number) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <ProductGrid
        products={products}
        priority={priority}
        {...(promoAfter !== undefined
          ? {
              promo: {
                headline: "Fixture",
                support: "Synthetic promo",
                cta: "Browse",
                to: "/",
                theme: "neutral" as const,
              },
              promoAfter,
            }
          : {})}
      />,
    ),
  );
  return [...host.querySelectorAll("article img")];
}
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});
it("eagerly loads two cards in the initial mobile row, with only the first high priority", () => {
  const images = render(true);
  expect(images.map((image) => image.getAttribute("loading"))).toEqual([
    "eager",
    "eager",
    "lazy",
    "lazy",
    "lazy",
    "lazy",
  ]);
  expect(images.map((image) => image.getAttribute("fetchpriority"))).toEqual([
    "high",
    "auto",
    "auto",
    "auto",
    "auto",
    "auto",
  ]);
  for (const image of images) {
    expect(image.parentElement?.className).toContain("aspect-square");
    expect(image.getAttribute("decoding")).toBe("async");
  }
});
it("keeps subsequent grids lazy", () => {
  expect(
    render(false).every(
      (image) =>
        image.getAttribute("loading") === "lazy" && image.getAttribute("fetchpriority") === "auto",
    ),
  ).toBe(true);
});
it("does not reset image priority after an inline promotion", () => {
  const images = render(true, 1);
  expect(images.map((image) => image.getAttribute("loading"))).toEqual([
    "eager",
    "eager",
    "lazy",
    "lazy",
    "lazy",
    "lazy",
  ]);
  expect(images.filter((image) => image.getAttribute("fetchpriority") === "high")).toHaveLength(1);
});
