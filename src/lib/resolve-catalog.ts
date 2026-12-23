import { CATEGORY_GROUPS, categoryGroup, customerCategories } from "@/lib/category-groups";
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
  apiCategoryIds?: number[];
} | null> {
  const list = await getCategories();
  const id = parseApiCategoryId(slug);
  const match = list.find(
    (c) => c.id === id || categorySlugFromApi(c) === slug || slugify(c.name) === slug,
  );
  const definition =
    CATEGORY_GROUPS.find(
      (group) => group.slug === slug || group.names.some((name) => slugify(name) === slug),
    ) ??
    (id != null ? categoryGroup({ id }) : undefined) ??
    (match ? categoryGroup(match) : undefined);
  if (definition) {
    const members = list.filter((c) => categoryGroup(c)?.slug === definition.slug);
    const category =
      customerCategories(members)[0] ??
      mapApiCategoryToCatalog({ id: definition.ids[0], name: definition.name });
    const ids = members.map((c) => c.id);
    return { category, apiCategoryId: ids[0] ?? null, apiCategoryIds: ids };
  }
  if (match)
    return {
      category: mapApiCategoryToCatalog(match),
      apiCategoryId: match.id,
      apiCategoryIds: [match.id],
    };
  const mock = getCategory(slug);
  return mock ? { category: mock, apiCategoryId: null, apiCategoryIds: [] } : null;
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
  filters: { category_id?: number; categoryGroup?: string; brand?: string } = {},
) {
  if (filters.categoryGroup) {
    const resolved = await resolveCategory(filters.categoryGroup);
    const products = resolved
      ? await fetchGroupProducts(resolved.apiCategoryIds ?? [], filters.brand)
      : [];
    if (sort === "price_asc") products.sort((a, b) => a.price - b.price);
    else if (sort === "price_desc") products.sort((a, b) => b.price - a.price);
    else if (sort === "rating") products.sort((a, b) => b.rating - a.rating);
    else products.sort((a, b) => b.apiId - a.apiId);
    return {
      products: products.slice((page - 1) * limit, page * limit),
      page,
      hasMore: products.length > page * limit,
      sort,
    };
  }
  const apiFilters = {
    ...(filters.category_id ? { category_id: filters.category_id } : {}),
    ...(filters.brand ? { brand: filters.brand } : {}),
  };
  const data = await getMarketplaceDevices({ page, limit, sort, ...apiFilters });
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

  const mappedCategories = customerCategories(categories);
  const allProducts = (productsData.devices ?? []).map(mapMarketplaceDeviceToCatalog);

  return {
    categories: mappedCategories,
    products: allProducts,
    pagination: productsData.pagination,
  };
}

/** Fetch every member page before applying shopper sorting, filters and pagination. */
export async function fetchGroupProducts(ids: number[], brand?: string, previewLimit?: number) {
  const batches = await Promise.all(
    ids.map(async (id) => {
      const products: CatalogProduct[] = [];
      let page = 1;
      while (true) {
        const result = await fetchCategoryProducts(id, page, previewLimit ?? 100, brand);
        products.push(...result.products);
        if (
          (previewLimit && products.length >= previewLimit) ||
          !paginationHasNext(page, result.pagination)
        )
          break;
        page++;
      }
      return products;
    }),
  );
  const merged = [...new Map(batches.flat().map((product) => [product.apiId, product])).values()];
  return previewLimit ? merged.slice(0, previewLimit) : merged;
}
