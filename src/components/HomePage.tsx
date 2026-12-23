import { homepageCategories } from "@/lib/category-groups";
import { useEffect, useState } from "react";
import { ContinueBrowsing } from "@/components/ContinueBrowsing";
import { CategoryTile } from "@/components/CategoryTile";
import { ProductRail } from "@/components/ProductGrid";
import { SectionHeader, ViewAllLink } from "@/components/SectionHeader";
import { TrustStrip } from "@/components/TrustStrip";
import { filterHotSales, filterSpecialOffers } from "@/lib/catalog-api";
import { loadHomeFeed } from "@/lib/resolve-catalog";
import { getPromotions } from "@/lib/cms/promotions";
import { PromotionSlot } from "@/components/promotions/PromotionSlot";
import { MobileHomeCatalog } from "@/components/MobileHomeCatalog";
import { DefaultHomeHero } from "@/components/promotions/DefaultHomeHero";

function HomePromotionRails({ initial }: { initial: Awaited<ReturnType<typeof getPromotions>> }) {
  const [promotions, setPromotions] = useState(initial);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setPromotions(initial);
  }, [initial]);
  useEffect(() => {
    let cancelled = false;
    const scheduledAt = Date.now();
    const nextEnd = Math.min(
      ...promotions.flatMap(({ schedule }) =>
        schedule.endsAt && Date.parse(schedule.endsAt) > scheduledAt
          ? [Date.parse(schedule.endsAt)]
          : [],
      ),
    );
    const timer = window.setTimeout(
      async () => {
        setNow(Date.now());
        const records = await getPromotions("home_promo_rails");
        if (!cancelled) {
          setNow(Date.now());
          setPromotions(records);
        }
      },
      Math.max(0, Math.min(nextEnd - Date.now(), 60_000)),
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [promotions]);
  const active = promotions.filter(
    ({ schedule }) =>
      (!schedule.startsAt || Date.parse(schedule.startsAt) <= now) &&
      (!schedule.endsAt || Date.parse(schedule.endsAt) > now),
  );
  return <PromotionSlot placement="home_promo_rails" promotions={active} />;
}

export function HomePage({
  data,
}: {
  data: Awaited<ReturnType<typeof loadHomeFeed>> & {
    promotions: Awaited<ReturnType<typeof getPromotions>>;
    promoRails: Awaited<ReturnType<typeof getPromotions>>;
  };
}) {
  const { categories, products, promotions, promoRails } = data;
  const [historyCleared, setHistoryCleared] = useState(0);
  const navCategories = homepageCategories(categories);
  const hotDeals = filterHotSales(products).slice(0, 8);
  const hotFallback = hotDeals.length ? hotDeals : filterSpecialOffers(products).slice(0, 8);
  const recommended = products.slice(0, 8);

  return (
    <>
      <div className="hidden md:block">
        <PromotionSlot
          placement="home_hero"
          promotions={promotions}
          fallback={<DefaultHomeHero />}
          heroHeading="h1"
        />
      </div>

      <ContinueBrowsing onClear={() => setHistoryCleared((value) => value + 1)} />
      <MobileHomeCatalog products={products} historyCleared={historyCleared} />

      {navCategories.length > 0 ? (
        <section className="shell py-10 md:py-14">
          <SectionHeader
            title="Start where you shop most"
            action={<ViewAllLink to="/categories" label="All categories" />}
          />
          {navCategories.length ? (
            <div className="grid min-w-0 grid-flow-col auto-cols-[112px] gap-3 overflow-x-auto pb-2 lg:auto-cols-fr lg:grid-cols-8">
              {navCategories.map((c) => (
                <CategoryTile key={c.slug} category={c} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Categories will appear when the shop catalog is ready.
            </p>
          )}
        </section>
      ) : null}

      {hotFallback.length > 0 ? (
        <section className="shell pb-10 md:pb-14">
          <SectionHeader
            title="Hot deals this week"
            description="Highlights from shops across the mall."
            action={<ViewAllLink to="/deals" label="All deals" />}
          />
          <ProductRail products={hotFallback} label="Hot deals" />
        </section>
      ) : null}

      <PromotionSlot placement="home_banner_1" promotions={promotions} />

      <PromotionSlot placement="home_product_rail_1" promotions={promotions} />

      <PromotionSlot placement="home_square_tiles" promotions={promotions} />
      <HomePromotionRails initial={promoRails} />

      <PromotionSlot placement="home_inline_1" promotions={promotions} />

      {recommended.length > 0 ? (
        <section className="shell pb-12 md:pb-16">
          <ProductRail
            products={recommended}
            label="Recommended products"
            header={
              <SectionHeader
                title="Recommended for you"
                description="Fresh listings from the marketplace."
                action={<ViewAllLink to="/products" label="View all products" />}
              />
            }
          />
        </section>
      ) : null}

      <PromotionSlot placement="home_banner_2" promotions={promotions} />
      <TrustStrip />
    </>
  );
}
