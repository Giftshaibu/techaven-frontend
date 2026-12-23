// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ImageStage } from "./ImageStage";
import { ProductCard } from "./ProductCard";
import { ProductGrid, ProductRail } from "./ProductGrid";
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

it("keeps labelled save and compare controls and never adds a card basket action", () => {
  render(false);
  const card = host.querySelector("article")!;
  expect(card.querySelectorAll("button")).toHaveLength(2);
  expect(
    card.querySelector('button[aria-label="Save Fixture 0 to your list"][aria-pressed="false"]'),
  ).not.toBeNull();
  expect(
    card.querySelector('button[aria-label="Add Fixture 0 to compare"][aria-pressed="false"]'),
  ).not.toBeNull();
  expect(card.querySelector('button[aria-label*="basket"]')).toBeNull();
});
it("uses one seller slot with inline real ratings and no separate rating row", () => {
  render(false);
  act(() => root.render(<ProductCard product={{ ...products[0]!, reviews: 0, rating: 0 }} />));
  expect(host.textContent).not.toContain("0.0");
  expect(host.textContent).not.toContain("From ");
  const emptySlot = host.querySelector("h3")!.nextElementSibling!;
  expect(emptySlot.className).toContain("h-4");
  act(() => root.render(<ProductCard product={{ ...products[0]!, shopName: "Real shop" }} />));
  expect(host.textContent).toContain("From Real shop");
  expect(emptySlot.nextElementSibling!.className).not.toContain("h-4");
  const sellerSlot = host.querySelector("h3")!.nextElementSibling!;
  expect(sellerSlot.textContent).toContain("From Real shop");
  expect(sellerSlot.textContent).toContain("4.0");
});
it("hides empty grids and rails", () => {
  render(false);
  act(() =>
    root.render(
      <>
        <ProductGrid products={[]} />
        <ProductRail products={[]} />
      </>,
    ),
  );
  expect(host.children).toHaveLength(0);
});

it("blends contained photos only and keeps missing photos on the same square stage", () => {
  render(false);
  const image = host.querySelector("img")!;
  expect(image.className).toContain("mix-blend-multiply");
  expect(image.className).toContain("object-contain");
  expect(image.className).toContain("p-[8%]");
  act(() => root.render(<ImageStage src="/photo.jpg" fit="cover" />));
  expect(host.querySelector("img")!.className).not.toContain("mix-blend-multiply");
  act(() => root.render(<ImageStage />));
  expect(host.textContent).toContain("Photo unavailable");
  expect(host.firstElementChild!.className).toContain("aspect-square");
  expect(host.firstElementChild!.className).toContain("bg-stage");
});
