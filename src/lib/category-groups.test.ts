import { describe, expect, it } from "vitest";
import {
  CATEGORY_GROUPS,
  categoryGroup,
  categoryIdentity,
  customerCategories,
  homepageCategories,
} from "./category-groups";
import type { ApiCategory } from "@/integrations/techaven/types";

const category = (id: number, name: string, count = 1): ApiCategory => ({
  id,
  name,
  brands: [{ slug: "brand", name: "Brand", image: null, product_count: count }],
});

describe("customer category groups", () => {
  it("maps every API member by id, with id taking priority over name", () => {
    for (const group of CATEGORY_GROUPS)
      for (const id of group.ids) {
        expect(categoryGroup({ id, name: "Other" })?.slug).toBe(group.slug);
      }
    expect(categoryGroup({ id: 2, name: "Smartphones" })?.slug).toBe("computers");
  });
  it("falls back to case-insensitive API names", () => {
    for (const group of CATEGORY_GROUPS)
      for (const name of group.names) {
        expect(categoryGroup({ id: 999, name: ` ${name.toLowerCase()} ` })?.slug).toBe(group.slug);
      }
  });
  it("keeps an unknown category's own label and route", () => {
    expect(categoryIdentity({ id: 99, name: "Cameras" })).toMatchObject({
      name: "Cameras",
      slug: "c-99",
    });
    expect(categoryIdentity({ id: 99, name: "Cameras", slug: "cameras" }).slug).toBe("cameras");
  });
  it("merges members and brands without mutating API records; hides empty groups", () => {
    const input = [
      category(2, "Laptops", 3),
      category(42, "Desktop Computers", 4),
      category(5, "Gaming", 0),
      category(35, "PAYGO", 0),
    ];
    const groups = customerCategories(input);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      name: "Computers",
      apiCategoryIds: [2, 42],
      productCount: 7,
    });
    expect(groups[0].brandTiles?.[0].product_count).toBe(7);
    expect(input[0].brands?.[0].product_count).toBe(3);
  });
  it("selects exactly the top eight nonempty groups by marketplace count", () => {
    const input = CATEGORY_GROUPS.map((group, index) =>
      category(group.ids[0], group.name, 20 - index),
    );
    const groups = customerCategories(input.reverse());
    expect(groups).toHaveLength(9);
    expect(homepageCategories(groups).map((group) => group.slug)).toEqual(
      CATEGORY_GROUPS.slice(0, 8).map((group) => group.slug),
    );
    expect(homepageCategories(groups).some((group) => group.slug === "tablets")).toBe(false);
  });
});
