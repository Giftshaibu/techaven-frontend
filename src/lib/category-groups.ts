import type { ApiCategory } from "@/integrations/techaven/types";
import type { Category } from "@/data/catalog";

export const CATEGORY_GROUPS = [
  {
    name: "Smartphones",
    slug: "smartphones",
    ids: [1],
    names: ["Smartphones"],
    icon: "smartphone-2-linear",
  },
  {
    name: "Computers",
    slug: "computers",
    ids: [2, 42],
    names: ["Laptops", "Desktop Computers"],
    icon: "laptop-minimalistic-linear",
  },
  {
    name: "Accessories",
    slug: "accessories",
    ids: [6, 39],
    names: ["Accessories", "Phone Accessories"],
    icon: "box-minimalistic-linear",
  },
  {
    name: "Audio",
    slug: "audio",
    ids: [34, 3],
    names: ["Audio", "Audio Devices"],
    icon: "headphones-round-linear",
  },
  {
    name: "Repair & Tools",
    slug: "repair-tools",
    ids: [38],
    names: ["Electronics"],
    icon: "settings-linear",
  },
  {
    name: "Televisions",
    slug: "televisions",
    ids: [37],
    names: ["Televisions"],
    icon: "tv-linear",
  },
  {
    name: "Home Appliances",
    slug: "home-appliances",
    ids: [41],
    names: ["Home Appliances"],
    icon: "box-minimalistic-linear",
  },
  {
    name: "Wearables",
    slug: "wearables",
    ids: [40, 4],
    names: ["Smartwatches", "Wearables"],
    icon: "watch-round-linear",
  },
  { name: "Tablets", slug: "tablets", ids: [36], names: ["Tablets"], icon: "tablet-linear" },
];

export function categoryGroup(category: { id?: number; name?: string }) {
  return (
    CATEGORY_GROUPS.find((group) => group.ids.includes(Number(category.id))) ??
    CATEGORY_GROUPS.find((group) =>
      group.names.some((name) => name.toLowerCase() === category.name?.trim().toLowerCase()),
    )
  );
}

export function categoryIdentity(category: { id?: number; name?: string; slug?: string }) {
  const group = categoryGroup(category);
  return (
    group ?? {
      name: category.name ?? "Category",
      slug: category.slug || `c-${category.id}`,
      icon: "box-minimalistic-linear",
    }
  );
}

export type CustomerCategory = Category & { apiCategoryIds: number[]; productCount: number };

/** Counts are marketplace device counts, never stock or seller offer counts. */
export function customerCategories(categories: ApiCategory[]): CustomerCategory[] {
  const groups = new Map<string, CustomerCategory>();
  for (const category of categories) {
    const identity = categoryIdentity(category);
    let group = groups.get(identity.slug);
    if (!group) {
      group = {
        slug: identity.slug,
        name: identity.name,
        icon: identity.icon,
        blurb: `Shop ${identity.name.toLowerCase()} on Techaven.`,
        subcategories: [],
        brands: [],
        brandTiles: [],
        apiCategoryIds: [],
        productCount: 0,
      };
      groups.set(identity.slug, group);
    }
    group.apiCategoryIds.push(category.id);
    group.productCount += (category.brands ?? []).reduce(
      (sum, brand) => sum + brand.product_count,
      0,
    );
    for (const brand of category.brands ?? []) {
      const existing = group.brandTiles!.find((item) => item.slug === brand.slug);
      if (existing) existing.product_count += brand.product_count;
      else group.brandTiles!.push({ ...brand });
    }
    group.brands = group.brandTiles!.map((brand) => brand.name);
  }
  return [...groups.values()]
    .filter((group) => group.productCount > 0)
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name));
}

export function homepageCategories(categories: CustomerCategory[]) {
  return [...categories]
    .filter((group) => group.productCount > 0)
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name))
    .slice(0, 8);
}
