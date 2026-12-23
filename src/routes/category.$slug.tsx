import { CatalogueControls } from "@/components/CatalogueControls";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BrandTiles } from "@/components/BrandTiles";
import { Icon } from "@/components/Icon";
import { MegaHeader } from "@/components/MegaHeader";
import { ProductGrid } from "@/components/ProductGrid";
import { cn } from "@/lib/utils";
import { fetchCategoryProducts, resolveCategory } from "@/lib/resolve-catalog";
import { getPromotions } from "@/lib/cms/promotions";
import { PromotionSlot } from "@/components/promotions/PromotionSlot";

type Search = { brand?: string };

export const Route = createFileRoute("/category/$slug")({
  validateSearch: (search: Record<string, unknown>): Search =>
    typeof search["brand"] === "string" ? { brand: search["brand"] } : {},
  loaderDeps: ({ search }) => ({ brand: search.brand }),
  loader: async ({ params, deps }) => {
    const resolved = await resolveCategory(params.slug);
    if (!resolved) throw notFound();
    let products = [] as Awaited<ReturnType<typeof fetchCategoryProducts>>["products"];
    if (resolved.apiCategoryId != null) {
      const canonicalBrand =
        resolved.category.brandTiles?.find(
          (b) =>
            b.slug === deps.brand?.toLowerCase() ||
            b.name.toLowerCase() === deps.brand?.toLowerCase(),
        )?.slug ?? deps.brand?.toLowerCase();
      const data = await fetchCategoryProducts(resolved.apiCategoryId, 1, 100, canonicalBrand);
      products = data.products;
      const pages = Number((data.pagination as { total_pages?: number })?.total_pages ?? 1);
      for (let page = 2; page <= pages; page++) {
        const next = await fetchCategoryProducts(resolved.apiCategoryId, page, 100, canonicalBrand);
        products.push(...next.products);
      }
    }
    const [hero, inline1, inline2] = await Promise.all([
      getPromotions("category_hero"),
      getPromotions("category_inline_1"),
      getPromotions("category_inline_2"),
    ]);
    return { category: resolved.category, products, promotions: [...hero, ...inline1, ...inline2] };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Category unavailable — Techaven" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const { category } = loaderData;
    const title = `${category.name} — Techaven`;
    return {
      meta: [
        { title },
        { name: "description", content: category.blurb },
        { property: "og:title", content: title },
        { property: "og:description", content: category.blurb },
      ],
    };
  },
  component: CategoryPage,
});

const sorts = ["Recommended", "Price: low to high", "Price: high to low", "Top rated"] as const;

function CategoryPage() {
  const { category, products: all, promotions } = Route.useLoaderData();
  const { brand: brandFromUrl } = Route.useSearch();
  const navigate = Route.useNavigate();
  const brand = brandFromUrl ?? null;
  const setBrand = (value: string | null) => navigate({ search: value ? { brand: value } : {} });
  const [shopFilter, setShopFilter] = useState<string | null>(null);
  const [condition, setCondition] = useState<"all" | "new" | "refurbished">("all");
  const [sort, setSort] = useState<(typeof sorts)[number]>("Recommended");
  const [visible, setVisible] = useState(8);
  useEffect(() => {
    setVisible(8);
    setShopFilter(null);
  }, [category.slug, brand]);

  const shopsInCategory = useMemo(() => {
    const names = new Map<string, string>();
    for (const p of all) {
      if (!names.has(p.shop)) names.set(p.shop, p.shopName ?? p.shop);
    }
    return [...names.entries()].map(([slug, name]) => ({ slug, name }));
  }, [all]);

  const filtered = useMemo(() => {
    let list = all;
    if (shopFilter) list = list.filter((p) => p.shop === shopFilter);
    if (condition === "new") list = list.filter((p) => p.condition === "New");
    if (condition === "refurbished") list = list.filter((p) => p.condition.includes("refurbished"));

    const sorted = [...list];
    if (sort === "Price: low to high") sorted.sort((a, b) => a.price - b.price);
    if (sort === "Price: high to low") sorted.sort((a, b) => b.price - a.price);
    if (sort === "Top rated") sorted.sort((a, b) => b.rating - a.rating);
    return sorted;
  }, [all, brand, shopFilter, condition, sort]);

  const shown = filtered.slice(0, visible);

  return (
    <>
      <div className="shell flex items-center gap-2 py-4 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-brand-500">
          Techaven
        </Link>
        <Icon name="alt-arrow-right-linear" className="h-3.5 w-3.5" />
        <Link to="/categories" className="hover:text-brand-500">
          Categories
        </Link>
        <Icon name="alt-arrow-right-linear" className="h-3.5 w-3.5" />
        <span className="font-semibold text-ink-800">{category.name}</span>
      </div>

      {promotions.some((p) => p.placement === "category_hero") ? (
        <PromotionSlot
          placement="category_hero"
          promotions={promotions}
          context={{ categorySlug: category.slug, brandSlug: brand ?? undefined }}
        />
      ) : !category.brandTiles?.length ? (
        <MegaHeader
          eyebrow="Category"
          title={category.name}
          support={category.blurb}
          actions={[
            { label: `Shop ${category.name.toLowerCase()}`, to: "/deals" },
            { label: "Compare devices", to: "/compare" },
          ]}
          stages={[category.slug, category.slug, category.slug]}
          tone="brand-soft"
        />
      ) : null}
      {category.brandTiles?.length ? (
        <section className="shell border-b border-border py-5">
          {promotions.some((p) => p.placement === "category_hero") ? (
            <h2 className="mb-3 text-sm font-semibold">Shop by brand</h2>
          ) : (
            <h1 className="mb-3 text-2xl font-bold text-ink-800">{category.name}</h1>
          )}
          <BrandTiles category={category} />
        </section>
      ) : null}
      {category.subcategories.length > 0 ? (
        <section className="shell py-8">
          <div className="flex flex-wrap gap-2">
            {category.subcategories.map((sub) => (
              <span
                key={sub}
                className="rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium text-ink-800"
              >
                {sub}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section className="shell pt-4 pb-12 md:pb-16">
        <div className="flex items-center justify-end border-b border-border pb-3">
          <CatalogueControls
            filters={
              <>
                <select
                  aria-label="Filter by brand"
                  value={brand ?? ""}
                  onChange={(e) => setBrand(e.target.value || null)}
                  className="rounded-lg border border-border bg-surface p-2"
                >
                  <option value="">All brands</option>
                  {(category.brandTiles ?? []).map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by shop"
                  value={shopFilter ?? ""}
                  onChange={(e) => setShopFilter(e.target.value || null)}
                  className="rounded-lg border border-border bg-surface p-2"
                >
                  <option value="">All shops</option>
                  {shopsInCategory.map((shop) => (
                    <option key={shop.slug} value={shop.slug}>
                      {shop.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by condition"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as typeof condition)}
                  className="rounded-lg border border-border bg-surface p-2"
                >
                  <option value="all">Any condition</option>
                  <option value="new">New</option>
                  <option value="refurbished">Refurbished</option>
                </select>
              </>
            }
            sort={
              <select
                aria-label="Sort products"
                value={sort}
                onChange={(e) => setSort(e.target.value as (typeof sorts)[number])}
                className="rounded-lg border border-border bg-surface p-2"
              >
                {sorts.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            }
          />
        </div>
        <div className="pt-8">
          {shown.length ? (
            <>
              <ProductGrid products={shown.slice(0, 8)} priority />
              <PromotionSlot
                placement="category_inline_1"
                promotions={promotions}
                context={{ categorySlug: category.slug, brandSlug: brand ?? undefined }}
              />
              {shown.length > 8 ? (
                <div className="mt-10">
                  <ProductGrid products={shown.slice(8)} />
                </div>
              ) : null}
            </>
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No products match those filters yet.
            </p>
          )}
        </div>

        {visible < filtered.length ? (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setVisible((v) => v + 8)}
              className="rounded-lg border border-border bg-surface px-6 py-3 text-sm font-semibold text-ink-800 hover:bg-stage"
            >
              Load more products
            </button>
          </div>
        ) : null}

        <PromotionSlot
          placement="category_inline_2"
          promotions={promotions}
          context={{ categorySlug: category.slug, brandSlug: brand ?? undefined }}
        />

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-3xl bg-info-soft p-8 md:flex-row md:items-center">
          <div>
            <h3 className="text-xl font-bold text-ink-800">
              Not sure which {category.name.toLowerCase().replace(/s$/, "")} to pick?
            </h3>
            <p className="mt-1.5 text-sm text-ink-800/70">
              Put your shortlist side by side and compare the specs that matter.
            </p>
          </div>
          <Link
            to="/compare"
            className="rounded-lg bg-brand-500 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Compare {category.name.toLowerCase()}
          </Link>
        </div>
      </section>
    </>
  );
}
