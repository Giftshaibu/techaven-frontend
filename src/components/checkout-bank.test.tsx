// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/checkout";
const mock = vi.hoisted(() => ({
  create: vi.fn(),
  submit: vi.fn(),
  navigate: vi.fn(),
  clear: vi.fn(),
  loadComponent: undefined as undefined | (() => Promise<React.ComponentType>),
}));
vi.mock("@tanstack/react-router", () => ({
  lazyRouteComponent: (load: () => Promise<Record<string, React.ComponentType>>, name: string) => {
    mock.loadComponent = async () => (await load())[name]!;
    return () => null;
  },
  createFileRoute: () => (options: unknown) => options,
  useNavigate: () => mock.navigate,
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
vi.mock("@/lib/cart", () => ({
  useCart: () => ({
    clear: mock.clear,
    lines: [
      { listingId: 1, quantity: 1, product: { apiId: 1, price: 30, name: "Synthetic product" } },
    ],
  }),
}));
vi.mock("@/lib/manual-payments", () => ({
  getCommerceConfig: async () => ({
    manual_payment: { enabled: true, account_number: "SYNTHETIC-ACCOUNT" },
  }),
  submitPaymentProof: mock.submit,
}));
vi.mock("@/integrations/techaven/customer", () => ({
  createOrder: mock.create,
  getCourierServices: async () => [],
  getProfile: async () => ({}),
  getShippingAddresses: async () => [
    {
      id: 1,
      label: "Home",
      name: "Test Shopper",
      phone: "000000000",
      city: "Lilongwe",
      address: "Test area",
      is_default: true,
    },
  ],
  addShippingAddress: vi.fn(),
}));
vi.mock("@/components/AddressDrawer", () => ({ AddressDrawer: () => null }));
vi.mock("@/components/ui/sheet", () => ({
  Sheet: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  SheetContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
  SheetDescription: ({ children }: { children: ReactNode }) => <p>{children}</p>,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
it("places a bank order without proof and navigates to the separate payment screen", async () => {
  mock.create.mockResolvedValue({ orders: [{ id: "ord_1" }] });
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Component = mock.loadComponent
    ? await mock.loadComponent()
    : (Route as unknown as { component: () => ReactNode }).component;
  async function click(text: string) {
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(
        [...host.querySelectorAll("button")].some((item) => item.textContent === text),
        `${text}: ${host.innerHTML}`,
      ).toBe(true);
    });
    const button = [...host.querySelectorAll("button")].find((item) => item.textContent === text)!;
    expect(button).toBeDefined();
    expect(button.disabled).toBe(false);
    await act(async () => button.click());
  }
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Component />
        </QueryClientProvider>,
      ),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await click("Continue to payment");
    await act(async () =>
      host.querySelector<HTMLInputElement>('input[value="bank-transfer"]')!.click(),
    );
    expect(host.querySelector('input[type="file"]')).toBeNull();
    expect(host.textContent).not.toContain("SYNTHETIC-ACCOUNT");
    expect(host.textContent).toContain("Copy one to continue on WhatsApp");
    await click("Review order");
    await click("Place order and pay");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(mock.create).toHaveBeenCalledWith(
      expect.objectContaining({ payment_method: "bank-transfer" }),
    );
    expect(mock.submit).not.toHaveBeenCalled();
    expect(mock.navigate).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "/orders/$reference",
        params: { reference: "ord_1" },
        hash: "payment-proof",
      }),
    );
  } finally {
    await act(async () => root.unmount());
    client.clear();
    host.remove();
  }
});
