import {
  getCategories,
  getMarketplaceDevice,
  getMarketplaceDevices,
  getShop,
  type ProductsQuery,
} from "@/integrations/techaven/customer";
import { TechavenApiError } from "@/integrations/techaven/client";
import { getCategory, getShop as getMockShop } from "@/data/catalog";
import type { Category } from "@/data/catalog";
import {
  categorySlugFromApi,
  mapApiCategoryToCatalog,
  mapMarketplaceDeviceToCatalog,
  mapApiShopToCatalog,
  parseApiCategoryId,
  parseApiShopId,
  type CatalogProduct,
  type CatalogShop,
} from "@/lib/catalog-api";

/** True only when the API confirms the record does not exist. */
export function isNotFoundError(error: unknown): boolean {
  return error instanceof TechavenApiError && error.status === 404;
}

/**
 * Runs a catalogue request, retrying once after a short pause on network
 * errors, timeouts and 5xx. A confirmed 404 becomes `null` (shown as "not
 * found"); any other failure is thrown so the route's error screen offers
 * "Try again" instead of wrongly telling the shopper the page doesn't exist.
 */
export async function fetchOrNull<T>(
  request: () => Promise<T>,
  retryDelayMs = 400,
): Promise<T | null> {
  try {
    return await request();
  } catch (error) {
    if (isNotFoundError(error)) return null;
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    try {
      return await request();
    } catch (retryError) {
      if (isNotFoundError(retryError)) return null;
      throw retryError;
    }
  }
}

export async function resolveProduct(slug: string): Promise<CatalogProduct | null> {
  const api = await fetchOrNull(() => getMarketplaceDevice(slug));
  return api ? mapMarketplaceDeviceToCatalog(api) : null;
}

export async function resolveShop(slug: string): Promise<CatalogShop | null> {
  const id = parseApiShopId(slug);
  if (id != null) {
    const api = await fetchOrNull(() => getShop(id));
    return api ? mapApiShopToCatalog(api) : null;
  }
  const mock = getMockShop(slug);
  if (!mock) return null;
  return { ...mock, apiId: 0 };
}

export async function resolveCategory(slug: string): Promise<{
  category: Category;
  apiCategoryId: number | null;
} | null> {
  const id = parseApiCategoryId(slug);
  if (id != null) {
    try {
      const list = await getCategories();
      const match = list.find((c) => c.id === id);
      if (match) {
        return { category: mapApiCategoryToCatalog(match), apiCategoryId: id };
      }
    } catch {
      /* fall through */
    }
  }
  const mock = getCategory(slug);
  if (mock) return { category: mock, apiCategoryId: null };
  try {
    const list = await getCategories();
    const bySlug = list.find((c) => categorySlugFromApi(c) === slug || slugify(c.name) === slug);
    if (bySlug) {
      return { category: mapApiCategoryToCatalog(bySlug), apiCategoryId: bySlug.id };
    }
  } catch {
    /* ignore */
  }
  return null;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function fetchProductsPage(page = 1, limit = 30) {
  const data = await getMarketplaceDevices({ page, limit });
  const products = (data.devices ?? []).map(mapMarketplaceDeviceToCatalog);
  return { products, pagination: data.pagination };
}

export async function fetchCategoryProducts(
  categoryId: number,
  page = 1,
  limit = 30,
  brand?: string,
) {
  const data = await getMarketplaceDevices({
    category_id: categoryId,
    page,
    limit,
    ...(brand ? { brand } : {}),
  });
  const products = (data.devices ?? []).map(mapMarketplaceDeviceToCatalog);
  return { products, pagination: data.pagination };
}

export async function fetchShopProducts(shopId: number, page = 1, limit = 30) {
  const data = await getMarketplaceDevices({ shop_id: shopId, page, limit });
  const products = (data.devices ?? []).map(mapMarketplaceDeviceToCatalog);
  return { products, pagination: data.pagination };
}

export async function searchCatalogProducts(q: string, page = 1, limit = 30) {
  const data = await getMarketplaceDevices({ search: q, page, limit });
  const products = (data.devices ?? []).map(mapMarketplaceDeviceToCatalog);
  return { products, pagination: data.pagination };
}

const PRODUCT_LIST_PAGE_SIZE = 48;

function paginationHasNext(page: number, raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const p = raw as Record<string, unknown>;
  if (typeof p["has_next"] === "boolean") return p["has_next"];
  const current = Number(p["current_page"] ?? page);
  const totalPages = Number(p["total_pages"]);
  if (Number.isFinite(current) && Number.isFinite(totalPages) && totalPages > 0) {
    return current < totalPages;
  }
  return false;
}

export async function fetchProductListing(
  page = 1,
  limit = PRODUCT_LIST_PAGE_SIZE,
  sort: NonNullable<ProductsQuery["sort"]> = "newest",
  filters: { category_id?: number; brand?: string } = {},
) {
  const data = await getMarketplaceDevices({ page, limit, sort, ...filters });
  const products = (data.devices ?? []).map(mapMarketplaceDeviceToCatalog);
  const hasMore =
    paginationHasNext(page, data.pagination) ||
    (products.length >= limit &&
      !paginationHasNext(page, data.pagination) &&
      data.pagination == null);
  return { products, page, hasMore, sort };
}

export async function loadHomeFeed() {
  const [categories, productsData] = await Promise.all([
    getCategories().catch(() => [] as Awaited<ReturnType<typeof getCategories>>),
    getMarketplaceDevices({ page: 1, limit: 30 }).catch(() => ({ devices: [], pagination: {} })),
  ]);

  const mappedCategories = categories.map(mapApiCategoryToCatalog);
  const allProducts = (productsData.devices ?? []).map(mapMarketplaceDeviceToCatalog);

  return {
    categories: mappedCategories,
    products: allProducts,
    pagination: productsData.pagination,
  };
}
