// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { Route as DetailRoute } from "@/routes/_authenticated/orders.$reference";
import { Route as OrdersRoute } from "@/routes/_authenticated/account.orders";
import { Route as AccountDetailsRoute } from "@/routes/_authenticated/account.index";
import { Route as CartRoute } from "@/routes/cart";
import { OrderSummary } from "./OrderSummary";
import { TechavenApiError } from "@/integrations/techaven/client";
import type { ApiOrder } from "@/integrations/techaven/types";

const mock = vi.hoisted(() => ({
  routeLoads: [] as (() => Promise<void>)[],
  getOrder: vi.fn(),
  getOrders: vi.fn(),
  quantity: vi.fn(),
  remove: vi.fn(),
  deleteAddress: vi.fn(),
  deletePayment: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  lazyRouteComponent: (load: () => Promise<Record<string, React.ComponentType>>, name: string) => {
    let Component: React.ComponentType;
    mock.routeLoads.push(async () => {
      Component = (await load())[name]!;
    });
    return () => createElement(Component);
  },
  createFileRoute: () => (options: object) => ({
    ...options,
    useParams: () => ({ reference: "7" }),
  }),
  Link: ({
    children,
    to,
    params,
    hash,
    ...props
  }: {
    children: ReactNode;
    to: string;
    params?: { reference: string };
    hash?: string;
  }) => (
    <a
      {...props}
      href={to.replace("$reference", params?.reference ?? "") + (hash ? `#${hash}` : "")}
    >
      {children}
    </a>
  ),
}));
vi.mock("@/integrations/techaven/customer", () => ({
  getOrder: mock.getOrder,
  getOrders: mock.getOrders,
  cancelOrder: vi.fn(),
  getCustomerSetup: async () => ({ requires_address: false }),
  getProfile: async () => ({ name: "Test shopper", phone_number: "000000000" }),
  getShippingAddresses: async () => [
    {
      id: 1,
      label: "Test",
      name: "Test shopper",
      phone: "000000000",
      city: "Lilongwe",
      address: "Synthetic address",
      is_default: false,
    },
  ],
  getPaymentMethods: async () => ({
    payment_methods: [{ id: 2, provider: "airtel", phone_number: "000000000", is_default: true }],
    available_providers: [{ slug: "airtel", name: "Airtel Money" }],
  }),
  deleteShippingAddress: mock.deleteAddress,
  deletePaymentMethod: mock.deletePayment,
  addPaymentMethod: vi.fn(),
  completeAddressSetup: vi.fn(),
  addShippingAddress: vi.fn(),
  updateShippingAddress: vi.fn(),
  setDefaultShippingAddress: vi.fn(),
  updateProfile: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
vi.mock("@/lib/techaven-hooks", () => ({ useShopsTabVisible: () => false }));
vi.mock("@/lib/cart", () => ({
  useCart: () => ({
    ready: true,
    syncing: false,
    setQuantity: mock.quantity,
    remove: mock.remove,
    clear: vi.fn(),
    lines: [
      {
        listingId: 9,
        slug: "test",
        quantity: 1,
        product: { name: "Test phone", price: 100, inStock: true },
      },
    ],
  }),
}));
vi.mock("@/components/AddressDrawer", () => ({ AddressDrawer: () => null }));
vi.mock("@/components/ManualPayment", () => ({
  ManualPayment: ({ footer }: { footer: ReactNode }) => <div>Bank payment{footer}</div>,
}));
vi.mock("@/components/AirtelPayment", () => ({
  AirtelPayment: ({ footer }: { footer: ReactNode }) => <div>Airtel payment{footer}</div>,
}));
vi.mock("@/components/DeliveryConfirmation", () => ({ DeliveryConfirmation: () => null }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeAll(async () => {
  await Promise.all(mock.routeLoads.map((load) => load()));
});
let root: Root;
let client: QueryClient;
let host: HTMLDivElement;
async function mount(node: ReactNode) {
  host = document.createElement("div");
  document.body.append(host);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(host);
  await act(async () =>
    root.render(<QueryClientProvider client={client}>{node}</QueryClientProvider>),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(host.textContent).not.toBe("Loading route");
  });
  return host;
}
afterEach(async () => {
  await act(async () => root?.unmount());
  client?.clear();
  host?.remove();
  sessionStorage.clear();
  vi.clearAllMocks();
});
const detail = DetailRoute as unknown as { component: () => ReactNode };
const orders = OrdersRoute as unknown as { component: () => ReactNode };
const cart = CartRoute as unknown as { component: () => ReactNode };
const fixture: ApiOrder = {
  id: 7,
  order_number: "TEST-7",
  status: "pending",
  payment_status: "unpaid",
  created_at: "2026-12-01T12:00:00Z",
  total: 100,
  items: [{ product_name: "Test phone", quantity: 2 }],
};
it.each(["loading", "error", "not found", "404", "bank", "airtel", "paid", "cancelled"])(
  "keeps direct All orders navigation above content: %s",
  async (branch) => {
    if (branch === "loading") mock.getOrder.mockImplementation(() => new Promise(() => {}));
    else if (branch === "error") mock.getOrder.mockRejectedValue(new Error("offline"));
    else if (branch === "404")
      mock.getOrder.mockRejectedValue(new TechavenApiError("Missing", 404));
    else
      mock.getOrder.mockResolvedValue(
        branch === "not found"
          ? null
          : {
              ...fixture,
              payment_method: branch === "bank" ? "bank-transfer" : "airtel",
              status: branch === "cancelled" ? "cancelled" : "pending",
              payment_status: branch === "paid" ? "paid" : "unpaid",
            },
      );
    const Component = detail.component;
    await mount(<Component />);
    const back = host.querySelector('a[href="/account/orders"]');
    expect(back?.textContent).toContain("All orders");
    expect(host.querySelector("section")?.querySelector("a")).toBe(back);
    if (["bank", "airtel", "paid", "cancelled"].includes(branch)) {
      expect(host.textContent).toContain("TEST-7");
      expect(host.textContent).toContain("1 Dec 2026");
      expect(host.querySelector('[aria-label="Order and payment status"]')).not.toBeNull();
    }
    if (branch === "error") expect(host.textContent).toContain("Retry");
    if (branch === "404") expect(host.textContent).toContain("Order not found");
  },
);
it("uses identical summary structure and exactly one CTA across payment states", async () => {
  const variants = [
    fixture,
    { ...fixture, id: 8, status: "delivered", payment_status: "paid" },
    { ...fixture, id: 9, payment_status: "failed" },
    { ...fixture, id: 10, payment_status: "pending_review" },
  ];
  await mount(
    <ul>
      {variants.map((order) => (
        <OrderSummary key={order.id} order={order} />
      ))}
    </ul>,
  );
  const rows = [...host.querySelectorAll("[data-order-summary]")];
  const shape = (element: Element): string =>
    element.tagName + [...element.children].map(shape).join();
  for (const row of rows) {
    expect(shape(row)).toBe(shape(rows[0]!));
    expect(row.querySelectorAll("a")).toHaveLength(1);
    expect(row.querySelectorAll('[aria-label="Order and payment status"] span')).toHaveLength(2);
  }
  expect(host.textContent).toContain("Awaiting review");
  expect(host.textContent).toContain("Failed");
  expect(host.textContent).not.toContain("Payment: unpaid");
});
it.each(["loading", "error", "empty", "filtered"])(
  "distinguishes order history state: %s",
  async (state) => {
    if (state === "loading") mock.getOrders.mockImplementation(() => new Promise(() => {}));
    else if (state === "error") mock.getOrders.mockRejectedValue(new Error("offline"));
    else mock.getOrders.mockResolvedValue(state === "empty" ? [] : [fixture]);
    const Component = orders.component;
    await mount(<Component />);
    if (state === "loading") expect(host.textContent).toContain("Fetching your orders");
    if (state === "error") {
      expect(host.textContent).toContain("Orders could not load");
      expect(host.textContent).not.toContain("No orders yet");
      mock.getOrders.mockResolvedValue([]);
      await act(async () =>
        [...host.querySelectorAll("button")]
          .find((button) => button.textContent === "Retry")!
          .click(),
      );
      await vi.waitFor(() => expect(host.textContent).toContain("No orders yet"));
    }
    if (state === "empty") expect(host.textContent).toContain("No orders yet");
    if (state === "filtered") {
      const selects = host.querySelectorAll("select");
      expect(selects).toHaveLength(2);
      await act(async () => {
        selects[0]!.value = "delivered";
        selects[0]!.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await act(async () => root.unmount());
      client.clear();
      host.remove();
      await mount(<Component />);
      expect(host.querySelector("select")?.value).toBe("delivered");
      expect(host.textContent).toContain("No orders match these filters");
      expect(host.textContent).not.toContain("No orders yet");
      await act(async () =>
        [...host.querySelectorAll("button")]
          .find((button) => button.textContent === "Reset")!
          .click(),
      );
      expect(host.querySelectorAll("[data-order-summary]")).toHaveLength(1);
    }
  },
);
it("basket stepper prevents decrement below one and keeps existing quantity and remove handlers", async () => {
  const Component = cart.component;
  await mount(<Component />);
  const decrement = host.querySelector<HTMLButtonElement>(
    '[aria-label="Decrease quantity of Test phone"]',
  )!;
  expect(decrement.disabled).toBe(true);
  await act(async () =>
    host
      .querySelector<HTMLButtonElement>('[aria-label="Increase quantity of Test phone"]')!
      .click(),
  );
  expect(mock.quantity).toHaveBeenCalledWith(9, 2);
  await act(async () =>
    host.querySelector<HTMLButtonElement>('[aria-label="Remove Test phone"]')!.click(),
  );
  expect(mock.remove).toHaveBeenCalledWith(9);
});

it("requires confirmation before deleting an address or payment method", async () => {
  const Component = (AccountDetailsRoute as unknown as { component: () => ReactNode }).component;
  const originalConfirm = window.confirm;
  const confirm = vi.fn(() => false);
  window.confirm = confirm;
  try {
    await mount(<Component />);
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(host.querySelector('[aria-label="Remove Test address"]')).not.toBeNull();
    });
    const address = host.querySelector<HTMLButtonElement>('[aria-label="Remove Test address"]')!;
    const payment = host.querySelector<HTMLButtonElement>(
      '[aria-label="Remove payment method 000000000"]',
    )!;
    expect(address.className).toContain("text-destructive");
    expect(payment.className).toContain("text-destructive");
    await act(async () => {
      address.click();
      payment.click();
    });
    expect(mock.deleteAddress).not.toHaveBeenCalled();
    expect(mock.deletePayment).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await act(async () => {
      address.click();
      payment.click();
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
    expect(mock.deleteAddress).toHaveBeenCalledWith(1);
    expect(mock.deletePayment.mock.calls[0]?.[0]).toBe(2);
  } finally {
    window.confirm = originalConfirm;
  }
});
