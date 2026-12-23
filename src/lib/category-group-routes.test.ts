import { beforeEach, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ categories: vi.fn(), devices: vi.fn() }));
vi.mock("@/integrations/techaven/customer", () => ({
  getCategories: api.categories,
  getMarketplaceDevices: api.devices,
}));
vi.mock("@/lib/cms/promotions", () => ({ getPromotions: async () => [] }));
vi.mock("@tanstack/react-router", () => ({
  lazyRouteComponent: () => () => null,
  createFileRoute: () => (options: unknown) => ({ options }),
  Link: () => null,
  notFound: () => ({ notFound: true }),
  redirect: (options: unknown) => ({ redirect: options }),
}));
import { Route } from "../routes/category.$slug";
import { fetchGroupProducts, fetchProductListing } from "@/lib/resolve-catalog";
const load = (
  Route as unknown as {
    options: {
      loader: (args: {
        params: { slug: string };
        deps: { brand?: string };
      }) => Promise<{ products: { apiId: number }[] }>;
    };
  }
).options.loader;
const device = (id: number) => ({
  id,
  slug: `device-${id}`,
  name: `Device ${id}`,
  category: { id: 2, name: "Laptops" },
  brand: null,
  variants: [],
  offers: [],
  images: [],
  variant_axes: [],
});
beforeEach(() => {
  vi.clearAllMocks();
  api.categories.mockResolvedValue([
    { id: 2, name: "Laptops" },
    { id: 42, name: "Desktop Computers" },
  ]);
  api.devices.mockImplementation(
    async ({ category_id, page }: { category_id: number; page: number }) => ({
      devices:
        category_id === 2 ? (page === 1 ? [device(1)] : [device(2)]) : [device(2), device(3)],
      pagination: { current_page: page, total_pages: category_id === 2 ? 2 : 1 },
    }),
  );
});
it("group route fetches every member page, merges and deduplicates products with brand filtering", async () => {
  const result = await load({ params: { slug: "computers" }, deps: { brand: "apple" } });
  expect(result.products.map((product) => product.apiId)).toEqual([1, 2, 3]);
  expect(api.devices).toHaveBeenCalledTimes(3);
  expect(api.devices).toHaveBeenCalledWith({
    category_id: 42,
    page: 1,
    limit: 100,
    brand: "apple",
  });
});
it("legacy /category/c-2 redirects to /category/computers preserving brand", async () => {
  await expect(load({ params: { slug: "c-2" }, deps: { brand: "apple" } })).rejects.toEqual({
    redirect: {
      to: "/category/$slug",
      params: { slug: "computers" },
      search: { brand: "apple" },
      replace: true,
    },
  });
  expect(api.devices).not.toHaveBeenCalled();
});
it("group listing sorts the merged collection before pagination", async () => {
  const result = await fetchProductListing(1, 2, "newest", { categoryGroup: "computers" });
  expect(result.products.map((product) => product.apiId)).toEqual([3, 2]);
  expect(result.hasMore).toBe(true);
  const next = await fetchProductListing(2, 2, "newest", { categoryGroup: "computers" });
  expect(next.products.map((product) => product.apiId)).toEqual([1]);
  expect(next.hasMore).toBe(false);
});

it("category rail previews bound each member request without loading the full catalog", async () => {
  const products = await fetchGroupProducts([2, 42], undefined, 1);
  expect(products).toHaveLength(1);
  expect(api.devices).toHaveBeenCalledTimes(2);
  expect(api.devices).toHaveBeenCalledWith({ category_id: 2, page: 1, limit: 1 });
});
