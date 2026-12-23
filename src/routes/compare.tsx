import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ProductCard } from "@/components/ProductCard";
import { ImageStage } from "@/components/ImageStage";
import { MegaHeader } from "@/components/MegaHeader";
import { formatMwk, getShop } from "@/data/catalog";
import { searchCatalogProducts } from "@/lib/resolve-catalog";
import { MAX_COMPARE_ITEMS, useComparedProducts, useCompareSelection } from "@/lib/compare";
import { cn } from "@/lib/utils";
import { getPromotions } from "@/lib/cms/promotions";
import { PromotionSlot } from "@/components/promotions/PromotionSlot";

export const Route = createFileRoute("/compare")({
  head: () => ({
    meta: [
      { title: "Compare devices side by side — Techaven" },
      {
        name: "description",
        content:
          "Pick two phones, laptops or tablets and see price, condition, seller and specifications side by side.",
      },
      { property: "og:title", content: "Compare devices side by side — Techaven" },
      {
        property: "og:description",
        content: "See price, condition, seller and specs for up to two devices at once.",
      },
    ],
  }),
  component: ComparePage,
});

function ComparePage() {
  const heroPromotions =
    useQuery({
      queryKey: ["promotions", "compare_hero"],
      queryFn: () => getPromotions("compare_hero"),
    }).data ?? [];
  const { selected, toggle, remove, clear, count, replaceAll } = useCompareSelection();
  const [query, setQuery] = useState("");
  const [differencesOnly, setDifferencesOnly] = useState(false);

  const chosen = useComparedProducts(selected, replaceAll);

  function getVariation(label: string) {
    const values = chosen
      .map((product) => product.specs.find((spec) => spec.label === label)?.value ?? "—")
      .filter((value) => value !== "—");
    return new Set(values).size > 1;
  }

  const specLabels = [...new Set(chosen.flatMap((p) => p.specs.map((s) => s.label)))];
  const visibleSpecLabels = differencesOnly
    ? specLabels.filter((label) => getVariation(label))
    : specLabels;

  const canCompare = chosen.length >= 2;
  const normalizedQuery = query.trim().toLowerCase();
  const { data: searchResults = [] } = useQuery({
    queryKey: ["compare-search", normalizedQuery],
    enabled: normalizedQuery.length >= 2,
    queryFn: async () => (await searchCatalogProducts(normalizedQuery, 1, 5)).products,
  });

  return (
    <>
      <PromotionSlot
        placement="compare_hero"
        promotions={heroPromotions}
        heroHeading="h1"
        fallback={
          <MegaHeader
            eyebrow="Compare"
            title="Compare before you buy"
            support="Pick two devices and see the differences side-by-side — price, condition, shop and specifications."
            stages={["smartphones", "laptops"]}
            tone="dark"
          />
        }
      />

      <section className="shell pb-16 pt-10 md:pt-14">
        <div className="rounded-[28px] border border-neutral-200 bg-surface p-4 md:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold tracking-normal text-ink-800">Shortlist</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink-800 md:text-3xl">
                Choose devices <span className="text-muted-foreground">({count}/3)</span>
              </h2>
            </div>

            <div className="grid grid-cols-2 items-stretch gap-2 md:flex">
              <Button
                variant="ghost"
                type="button"
                aria-pressed={differencesOnly}
                onClick={() => setDifferencesOnly((value) => !value)}
                className={cn(
                  "w-full border px-3 py-2 text-xs font-semibold md:text-sm",
                  differencesOnly
                    ? "border-brand-500 bg-brand-100 text-brand-700"
                    : "border-neutral-200 bg-stage text-ink-800 hover:border-neutral-400",
                )}
              >
                Differences only
              </Button>

              {selected.length > 0 ? (
                <Button
                  variant="ghost"
                  type="button"
                  onClick={clear}
                  className="min-w-0 whitespace-normal border border-neutral-200 bg-surface px-3 py-2 text-xs font-semibold text-ink-800 hover:border-neutral-400 md:text-sm"
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="compare-search" className="sr-only">
              Search products to compare
            </label>
            <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-050 px-4 py-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
              <Icon name="magnifier-linear" className="h-5 w-5 shrink-0 text-muted-foreground" />
              <input
                id="compare-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search products to compare..."
                className="min-w-0 flex-1 bg-transparent text-sm text-ink-800 outline-none placeholder:text-muted-foreground"
              />
            </div>

            {searchResults.length ? (
              <div className="mt-4 grid min-w-0 grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
                {searchResults.map((product) => {
                  const alreadySelected = selected.includes(product.slug);
                  const atLimit = selected.length >= MAX_COMPARE_ITEMS && !alreadySelected;
                  return (
                    <ProductCard
                      key={product.slug}
                      product={product}
                      compact
                      compareAction={{
                        disabled: atLimit,
                        onClick: () => {
                          toggle(product.slug, product.listingId);
                          if (!alreadySelected) setQuery("");
                        },
                      }}
                    />
                  );
                })}
              </div>
            ) : normalizedQuery ? (
              <p className="mt-3 text-sm text-muted-foreground">No products match that search.</p>
            ) : null}
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-ink-800">Selected devices</h3>
              {selected.length < MAX_COMPARE_ITEMS ? (
                <span className="text-xs text-muted-foreground">
                  {MAX_COMPARE_ITEMS - selected.length} slot(s) available
                </span>
              ) : null}
            </div>

            {chosen.length ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-2">
                {chosen.map((product) => (
                  <div
                    key={product.slug}
                    className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-050 p-2.5"
                  >
                    <ImageStage
                      category={product.category}
                      src={"imageUrl" in product ? (product.imageUrl as string) : undefined}
                      className="h-14 w-14 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink-800">{product.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatMwk(product.price)}
                      </p>
                    </div>
                    <IconButton
                      onClick={() => remove(product.slug)}
                      label={`Remove ${product.name} from selected devices`}
                      icon="close-circle-linear"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-info-soft px-4 py-3 text-sm text-ink-800/80">
                Search for products to start comparing.
              </p>
            )}
          </div>
        </div>

        {!canCompare ? (
          <div className="mt-8 rounded-[28px] border border-info-soft bg-info-soft p-6 text-sm text-ink-800/80 md:p-8">
            <p className="text-base font-semibold text-ink-800">
              {chosen.length === 1
                ? "Add one more product to compare."
                : "Search for products to start comparing."}
            </p>
            <p className="mt-2 max-w-xl">
              {chosen.length === 1
                ? "Choose another device to view a side-by-side comparison of price, shop, condition and core specs."
                : "Add two devices to view a side-by-side comparison of price, shop, condition and core specs."}
            </p>
          </div>
        ) : (
          <div className="mt-8 min-w-0 overflow-hidden rounded-[28px] border border-neutral-200 bg-surface">
            <div
              className="max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              role="region"
              aria-label="Device comparison"
              tabIndex={0}
            >
              <table className="w-full min-w-[760px] border-collapse text-left text-sm [overflow-wrap:anywhere]">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-20 w-40 border-b border-neutral-200 bg-neutral-050 px-4 py-4 text-[13px] font-semibold tracking-normal text-ink-800">
                      Device
                    </th>
                    {chosen.map((p) => (
                      <th key={p.slug} className="border-b border-neutral-200 px-4 py-4 align-top">
                        <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:gap-3">
                          <div className="min-w-0 flex-1">
                            <ImageStage
                              category={p.category}
                              src={"imageUrl" in p ? (p.imageUrl as string) : undefined}
                              className="w-16 rounded-xl md:w-28"
                            />
                            <Link
                              to="/product/$slug"
                              params={{ slug: p.slug }}
                              className="mt-3 block text-base font-semibold text-ink-800 transition-colors hover:text-brand-500"
                            >
                              {p.name}
                            </Link>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {("shopName" in p && typeof p.shopName === "string"
                                ? p.shopName
                                : undefined) ?? getShop(p.shop)?.name}
                            </p>
                          </div>

                          <IconButton
                            onClick={() => remove(p.slug)}
                            label={`Remove ${p.name} from comparison`}
                            icon="close-circle-linear"
                          />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  <tr className="border-b border-neutral-200">
                    <th className="sticky left-0 z-10 bg-neutral-050 px-4 py-4 text-left text-[13px] font-semibold tracking-normal text-ink-800">
                      Price
                    </th>
                    {chosen.map((p) => (
                      <td key={p.slug} className="px-4 py-4 align-top">
                        <span className="text-sm font-extrabold md:text-xl tracking-tight text-ink-800">
                          {formatMwk(p.price)}
                        </span>
                        {p.oldPrice ? (
                          <span className="ml-2 text-xs text-muted-foreground line-through">
                            {formatMwk(p.oldPrice)}
                          </span>
                        ) : null}
                      </td>
                    ))}
                  </tr>

                  <tr className="border-b border-neutral-200">
                    <th className="sticky left-0 z-10 bg-neutral-050 px-4 py-4 text-left text-[13px] font-semibold tracking-normal text-ink-800">
                      Condition
                    </th>
                    {chosen.map((p) => (
                      <td key={p.slug} className="px-4 py-4 align-top text-ink-800">
                        {p.condition}
                      </td>
                    ))}
                  </tr>

                  <tr className="border-b border-neutral-200">
                    <th className="sticky left-0 z-10 bg-neutral-050 px-4 py-4 text-left text-[13px] font-semibold tracking-normal text-ink-800">
                      Shop
                    </th>
                    {chosen.map((p) => (
                      <td key={p.slug} className="px-4 py-4 align-top text-ink-800">
                        {("shopName" in p && typeof p.shopName === "string"
                          ? p.shopName
                          : undefined) ?? getShop(p.shop)?.name}
                      </td>
                    ))}
                  </tr>

                  <tr className="border-b border-neutral-200">
                    <th className="sticky left-0 z-10 bg-neutral-050 px-4 py-4 text-left text-[13px] font-semibold tracking-normal text-ink-800">
                      Rating
                    </th>
                    {chosen.map((p) => (
                      <td key={p.slug} className="px-4 py-4 align-top text-ink-800">
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="star-bold" className="h-4 w-4 text-rating" />
                          <span className="font-semibold">{p.rating.toFixed(1)}</span>
                          <span className="text-muted-foreground">({p.reviews})</span>
                        </span>
                      </td>
                    ))}
                  </tr>

                  {visibleSpecLabels.map((label) => {
                    const hasVariation = getVariation(label);
                    return (
                      <tr key={label} className="border-b border-neutral-200">
                        <th className="sticky left-0 z-10 bg-neutral-050 px-4 py-4 text-left text-[13px] font-semibold tracking-normal text-ink-800">
                          {label}
                        </th>
                        {chosen.map((p) => {
                          const value = p.specs.find((s) => s.label === label)?.value ?? "—";
                          return (
                            <td
                              key={`${label}-${p.slug}`}
                              className={cn(
                                "px-4 py-4 align-top text-ink-800",
                                differencesOnly && hasVariation ? "bg-brand-100/40" : "bg-surface",
                                differencesOnly && !hasVariation && "text-ink-800/55",
                              )}
                            >
                              {value}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}

                  <tr>
                    <th className="sticky left-0 z-10 bg-neutral-050 px-4 py-4 text-left text-[13px] font-semibold tracking-normal text-ink-800">
                      Warranty
                    </th>
                    {chosen.map((p) => (
                      <td key={p.slug} className="px-4 py-4 align-top text-ink-800">
                        {p.warranty}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
