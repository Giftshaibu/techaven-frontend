// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "./__root";

const location = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useRouterState: ({ select }: { select: (state: { location: typeof location }) => unknown }) =>
    select({ location }),
  Outlet: () => <div>Route content</div>,
}));
vi.mock("@/components/Header", () => ({ Header: () => <header /> }));
vi.mock("@/components/Footer", () => ({ Footer: () => <footer /> }));
vi.mock("@/components/CompareBar", () => ({ CompareBar: () => <div data-testid="compare" /> }));
vi.mock("@/components/CustomerExperience", () => ({ CustomerExperience: () => null }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("@/lib/auth", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/lib/cart", () => ({
  CartProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/integrations/techaven/customer", () => ({ getPlatformSettings: vi.fn() }));
vi.mock("@/lib/techaven-hooks", () => ({ techavenKeys: {} }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.spyOn(Route, "useRouteContext").mockReturnValue({ queryClient: new QueryClient() });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

it.each([
  ["/checkout", false],
  ["/checkout/", false],
  ["/checkout-help", true],
  ["/auth", false],
  ["/auth/", false],
  ["/auth/sign-in", false],
  ["/auth/sign-up", false],
  ["/auth/reset", false],
  ["/", true],
  ["/authors", true],
] as const)("renders the expected footer on %s", (pathname, footerVisible) => {
  location.pathname = pathname;
  const Component = Route.options.component!;
  act(() => root.render(<Component />));
  expect(Boolean(container.querySelector("footer"))).toBe(footerVisible);
  expect(container.querySelector("header")).not.toBeNull();
  expect(container.querySelector("main")?.classList.contains("flex-1")).toBe(true);
  expect(container.querySelector('[data-testid="compare"]')).not.toBeNull();
});
