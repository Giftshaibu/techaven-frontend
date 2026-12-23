import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Icon } from "./Icon";
import { WhatsAppIcon } from "./icons/WhatsAppIcon";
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

it("keeps ticketed customer surfaces on Solar with only the documented WhatsApp exception", () => {
  for (const file of [
    "src/components/CatalogueControls.tsx",
    "src/components/Footer.tsx",
    "src/routes/product.$slug.tsx",
    "src/routes/_authenticated/checkout.tsx",
    "src/components/ManualPayment.tsx",
    "src/components/BankProofFields.tsx",
    "src/components/DeliveryConfirmation.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    expect(source, file).not.toContain("lucide-react");
    expect(source, file).not.toMatch(/<svg\b|<path\b|<IconifyIcon\b/);
    for (const match of source.matchAll(/import[^;]+from ["']([^"']+)["']/g)) {
      if (/icon/i.test(match[1]!)) {
        expect(["@/components/Icon", "@/components/icons/WhatsAppIcon"], file).toContain(match[1]);
      }
    }
  }
});

it("renders the documented WhatsApp brand exception accessibly at peer size", () => {
  const html = renderToStaticMarkup(<WhatsAppIcon />);
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('fill="currentColor"');
  expect(html).toContain('class="size-4"');
  expect(html).toContain('viewBox="0 0 24 24"');
  const handoff = readFileSync(
    "../TECHAVEN_CLAUDE_CODEX_WORKFLOW/evidence/UI-D1/HANDOFF.md",
    "utf8",
  );
  expect(handoff).toContain("src/components/icons/WhatsAppIcon.tsx");
  expect(handoff).toContain("WhatsApp brand mark only");
  expect(readFileSync("src/components/Footer.tsx", "utf8")).toMatch(
    /label: "WhatsApp",[\s\S]*?icon: <WhatsAppIcon className="size-4"/,
  );
});
