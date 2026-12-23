import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Icon } from "./Icon";
import { solarIcons } from "@/lib/solar-icons";

describe("local icons", () => {
  it("renders every bundled icon as SVG without fetching remote icon data", () => {
    const fetch = vi.fn(() => {
      throw new Error("External icon requests blocked");
    });
    vi.stubGlobal("fetch", fetch);
    for (const name of Object.keys(solarIcons)) {
      const html = renderToStaticMarkup(<Icon name={name} size={18} />);
      expect(html).toContain("<svg");
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toContain("https://");
    }
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

// Scan customer sources, including data-driven and conditional icon names, rather
// than only a hand-maintained list of the icons exercised by rendered fixtures.
it("resolves every Solar name declared in customer sources", () => {
  let checked = 0;
  function scan(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "portal") scan(file);
      } else if (/\.tsx?$/.test(entry.name) && !/\.test\.|^portal\.|solar-icons/.test(entry.name)) {
        const source = readFileSync(file, "utf8");
        for (const match of source.matchAll(
          /["']([a-z0-9-]+-(?:linear|bold|outline|duotone))["']/g,
        )) {
          if (match[1] === "font-bold") continue;
          expect(solarIcons[match[1]!], file + ": " + match[1]).toBeDefined();
          checked++;
        }
      }
    }
  }
  scan(path.resolve("src"));
  expect(checked).toBeGreaterThan(50);
});

it("rejects unknown names instead of silently displaying a question mark", () => {
  expect(() => renderToStaticMarkup(<Icon name="missing-icon" />)).toThrow("Unknown Solar icon");
});

it("keeps ticketed customer surfaces on Solar icons", () => {
  for (const file of [
    "src/components/CatalogueControls.tsx",
    "src/components/Footer.tsx",
    "src/routes/product.$slug.tsx",
    "src/routes/_authenticated/checkout.tsx",
    "src/components/ManualPayment.tsx",
    "src/components/BankProofFields.tsx",
    "src/components/DeliveryConfirmation.tsx",
  ]) {
    expect(readFileSync(file, "utf8"), file).not.toContain("lucide-react");
  }
});
