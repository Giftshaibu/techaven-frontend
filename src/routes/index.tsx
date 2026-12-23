import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/HomePage";
import { loadHomeFeed } from "@/lib/resolve-catalog";
import { getPromotions } from "@/lib/cms/promotions";

export const Route = createFileRoute("/")({
  loader: async () => {
    const placements = [
      "home_hero",
      "home_banner_1",
      "home_product_rail_1",
      "home_banner_2",
      "home_promo_rails",
      "home_square_tiles",
      "home_inline_1",
    ] as const;
    const [feedResult, ...promotionResults] = await Promise.allSettled([
      loadHomeFeed(),
      ...placements.map(getPromotions),
    ]);
    if (feedResult.status === "rejected") throw feedResult.reason;
    const promotions = promotionResults.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    );
    return {
      ...feedResult.value,
      promotions,
      promoRails: promotions.filter((record) => record.placement === "home_promo_rails"),
    };
  },
  head: () => ({
    meta: [
      { title: "Techaven — Malawi's electronics mall" },
      {
        name: "description",
        content:
          "Shop phones, laptops, audio and home electronics from verified Malawian shops. Compare devices, trade in your old tech and buy with buyer protection.",
      },
      { property: "og:title", content: "Techaven — Malawi's electronics mall" },
      {
        property: "og:description",
        content:
          "Many shops, one trusted place to buy electronics. Compare devices, trade in old tech and check out with buyer protection.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  return <HomePage data={Route.useLoaderData()} />;
}
