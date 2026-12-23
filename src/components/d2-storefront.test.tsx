// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  add: vi.fn(async () => {}),
}));
vi.mock("@tanstack/react-router", () => ({
  lazyRouteComponent: () => () => null,
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useLoaderData: () => state.data,
    useSearch: () => ({}),
  }),
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useNavigate: () => vi.fn(),
  notFound: vi.fn(),
}));
vi.mock("@/lib/cart", () => ({ useCart: () => ({ add: state.add, count: 0 }) }));
vi.mock("@/lib/compare", () => ({
  useCompareSelection: () => ({ toggle: vi.fn(), isSelected: () => false }),
}));
vi.mock("@/lib/techaven-hooks", () => ({ useShopsTabVisible: () => false }));
vi.mock("@/components/ContinueBrowsing", () => ({ ContinueBrowsing: () => null }));
vi.mock("@/components/MobileHomeCatalog", () => ({ MobileHomeCatalog: () => null }));
vi.mock("@/components/MobileShoppingBanner", () => ({ MobileShoppingBanner: () => null }));
vi.mock("@/components/promotions/PromotionSlot", () => ({ PromotionSlot: () => null }));
vi.mock("@/components/TrustStrip", () => ({ TrustStrip: () => null }));
vi.mock("@/components/ProductGrid", () => ({ ProductGrid: () => null, ProductRail: () => null }));
import { HomePage } from "./HomePage";
import { ProductDetails } from "../routes/product.$slug";
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const host = document.createElement("div");
const root = createRoot(host);
afterEach(() => {
  act(() => root.render(null));
  vi.clearAllMocks();
});
it("hides empty home deal and recommendation sections and excludes empty category tiles", () => {
  state.data = {
    products: [],
    categories: [
      { slug: "audio", name: "Audio", brandTiles: [{ product_count: 0 }] },
      {
        slug: "wearables",
        name: "Wearables",
        productCount: 6,
        apiCategoryIds: [40],
        brandTiles: [{ product_count: 6 }],
        icon: "watch-round-linear",
      },
    ],
    promotions: [],
    promoRails: [],
  };
  const Component = () => <HomePage data={state.data as Parameters<typeof HomePage>[0]["data"]} />;
  act(() => root.render(<Component />));
  expect(host.textContent).not.toContain("Hot deals this week");
  expect(host.textContent).not.toContain("Recommended for you");
  expect(host.textContent).not.toContain("Audio");
  expect(host.textContent).toContain("Wearables");
});
it("hides empty PDP metadata while preserving add to basket", async () => {
  const product = {
    slug: "fixture",
    name: "Fixture",
    category: "smartphones",
    brand: "Fixture",
    price: 900,
    rating: 0,
    reviews: 0,
    highlights: [],
    specs: [],
    condition: "New",
    warranty: "",
    delivery: "Pickup",
    listingId: 20,
    inStock: true,
  };
  state.data = { product, shops: [], shop: null, related: [], promotions: [] };
  const Component = () => (
    <ProductDetails data={state.data as Parameters<typeof ProductDetails>[0]["data"]} />
  );
  await act(async () => root.render(<Component />));
  expect(host.textContent).not.toContain("Good to know");
  expect(host.textContent).not.toContain("0 reviews");
  expect(host.textContent).not.toContain("Warranty not specified");
  const button = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Add to basket"),
  )!;
  expect(button.disabled).toBe(false);
  await act(async () => button.click());
  expect(state.add).toHaveBeenCalledWith(product);
  expect(host.textContent).toContain("Added to your basket");
});

it("shows real PDP reviews, highlights and warranty", async () => {
  state.data = {
    product: {
      slug: "reviewed",
      name: "Reviewed phone",
      brand: "Fixture",
      category: "smartphones",
      price: 900,
      rating: 4.5,
      reviews: 2,
      highlights: ["Real highlight"],
      specs: [],
      condition: "New",
      warranty: "12-month warranty",
    },
    shops: [],
    shop: null,
    related: [],
    promotions: [],
  };
  await act(async () =>
    root.render(
      <ProductDetails data={state.data as Parameters<typeof ProductDetails>[0]["data"]} />,
    ),
  );
  expect(host.textContent).toContain("2 reviews");
  expect(host.textContent).toContain("Good to know");
  expect(host.textContent).toContain("Real highlight");
  expect(host.textContent).toContain("12-month warranty");
});
