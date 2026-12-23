// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ManualPayment } from "./ManualPayment";
import { AddressLocation } from "./AddressLocation";
const mock = vi.hoisted(() => ({
  config: vi.fn(),
  context: vi.fn(),
  submit: vi.fn(),
  request: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@/lib/manual-payments", () => ({
  getCommerceConfig: mock.config,
  getPaymentContext: mock.context,
  submitPaymentProof: mock.submit,
  uploadPaymentProof: mock.upload,
  RECEIPT_TYPES: ["image/jpeg", "image/png", "application/pdf"],
}));
vi.mock("@/integrations/techaven/client", () => ({ techavenRequest: mock.request }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => createElement("a", {}, children),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | undefined;
let paymentClient: QueryClient;
async function mount(element: React.ReactElement) {
  const host = document.createElement("div");
  document.body.append(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  paymentClient = client;
  await act(async () => {
    root = createRoot(host);
    root.render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  return host;
}
afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  vi.clearAllMocks();
});
const context = {
  orders: [
    { id: 1, reference: "ORDER-ONE", total: "10.00", payment_status: "pending", status: "pending" },
    { id: 2, reference: "ORDER-TWO", total: "20.00", payment_status: "pending", status: "pending" },
  ],
  payable_order_ids: [1, 2],
  amount: "30.00",
  submissions: [],
};
describe("mobile commerce task states", () => {
  it.each([false, true])(
    "only hides the single-order reference when the detail header owns it (hide=%s)",
    async (hideOrderReference) => {
      mock.config.mockResolvedValue({ manual_payment: { enabled: false } });
      mock.context.mockResolvedValue({
        ...context,
        orders: [context.orders[0]],
        payable_order_ids: [1],
        amount: "10.00",
      });
      const host = await mount(
        <ManualPayment orderId={1} hideOrderReference={hideOrderReference} />,
      );
      expect(host.textContent?.includes("ORDER-ONE")).toBe(!hideOrderReference);
      expect(host.textContent).toContain("MWK 10");
    },
  );
  it("retains references for a multi-shop payment context even on an order detail", async () => {
    mock.config.mockResolvedValue({ manual_payment: { enabled: false } });
    mock.context.mockResolvedValue(context);
    const host = await mount(<ManualPayment orderId={1} hideOrderReference />);
    expect(host.textContent).toContain("ORDER-ONE");
    expect(host.textContent).toContain("ORDER-TWO");
  });
  it("preserves every checkout order and hides transfer form while configuration is incomplete", async () => {
    mock.config.mockResolvedValue({ manual_payment: { enabled: false } });
    mock.context.mockResolvedValue(context);
    const host = await mount(<ManualPayment orderId={1} />);
    expect(host.textContent).toContain("ORDER-ONE");
    expect(host.textContent).toContain("ORDER-TWO");
    expect(host.querySelector("form")).toBeNull();
  });
  it.each([null, "2099-01-01T00:00:00Z", "2000-01-01T00:00:00Z"])(
    "pending review restores WhatsApp with deadline %s",
    async (deadline) => {
      mock.config.mockResolvedValue({ manual_payment: { enabled: true } });
      mock.context.mockResolvedValue({
        ...context,
        deadline,
        submissions: [
          {
            id: "proof",
            status: "pending_review",
            whatsapp_url: "https://wa.me/265991234567?text=fixture",
          },
        ],
      });
      const host = await mount(<ManualPayment orderId={1} />);
      expect(host.textContent).toContain("Send proof on WhatsApp");
      expect(host.textContent).toContain("submitted for review");
      expect(host.textContent).not.toContain("payment has been approved");
      expect(host.querySelector("form")).toBeNull();
      const whatsapp = host.querySelector('a[href^="https://wa.me/"]');
      expect(whatsapp).not.toBeNull();
      expect(whatsapp?.className).toContain("bg-primary");
      expect(whatsapp?.querySelector("svg")).not.toBeNull();
    },
  );
  it("a rejected proof shows its reason and allows a corrected receipt", async () => {
    mock.config.mockResolvedValue({
      manual_payment: {
        enabled: true,
        account_name: "Fixture",
        account_number: "123",
        provider: "Fixture bank",
      },
    });
    mock.context.mockResolvedValue({
      ...context,
      submissions: [{ id: "proof", status: "rejected", rejection_reason: "Incorrect reference" }],
    });
    const host = await mount(<ManualPayment orderId={1} />);
    expect(host.textContent).toContain("Incorrect reference");
    expect(host.querySelector('input[type="file"]')).not.toBeNull();
  });
  it("uploads the receipt first, then submits bank, account name, amount and the stored receipt key", async () => {
    mock.config.mockResolvedValue({
      manual_payment: {
        enabled: true,
        account_name: "Fixture",
        account_number: "123",
        provider: "Fixture bank",
      },
    });
    mock.context.mockResolvedValue(context);
    let finish: (value: { key: string; url: string }) => void = () => {};
    mock.upload.mockImplementation((_file: File, onProgress: (n: number) => void) => {
      onProgress(42);
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    mock.submit.mockResolvedValue({ id: "proof", status: "pending_review" });
    const host = await mount(<ManualPayment orderId={1} />);
    const type = async (name: string, value: string) => {
      const input = host.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
          input,
          value,
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    expect(host.querySelector<HTMLInputElement>('input[name="declared_amount"]')!.value).toBe("30");
    await type("payer_bank", "National Bank");
    await type("payer_name", "Test Shopper");
    const file = new File(["%PDF-1.7"], "receipt.pdf", { type: "application/pdf" });
    const picker = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(picker, "files", { value: [file], configurable: true });
    await act(async () => {
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(host.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("42");
    await act(async () => {
      host.querySelector("form")!.requestSubmit();
    });
    expect(mock.submit).not.toHaveBeenCalled();
    expect(host.textContent).toContain("finish uploading");
    await act(async () => {
      finish({
        key: "payment-proofs/u1/receipt.pdf",
        url: "https://cdn.example.com/payment-proofs/u1/receipt.pdf",
      });
    });
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
    expect(host.textContent).toContain("receipt.pdf");
    await act(async () => {
      host.querySelector("form")!.requestSubmit();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mock.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        order_ids: [1, 2],
        payer_bank: "National Bank",
        payer_name: "Test Shopper",
        declared_amount: "30",
        receipt_key: "payment-proofs/u1/receipt.pdf",
      }),
    );
    expect(mock.submit.mock.calls[0]![0]).not.toHaveProperty("payment_reference");
  });
  it.each(["https://example.com/orders/ORDER-ONE#payment-proof", null])(
    "copies and hands off to WhatsApp with proof_url=%s",
    async (proof) => {
      const writeText = vi.fn(async (_value: string) => {});
      const clipboard = vi.spyOn(navigator.clipboard, "writeText").mockImplementation(writeText);
      const popup = vi.spyOn(window, "open").mockReturnValue(null);
      mock.config.mockResolvedValue({
        manual_payment: {
          enabled: true,
          whatsapp: "265991234567",
          destinations: Array.from({ length: 7 }, (_, i) => ({
            provider: "Fixture bank",
            account_name: "Company",
            account_number: String(100 + i),
            brand: "",
          })),
        },
      });
      mock.context.mockResolvedValue({
        ...context,
        deadline: new Date(Date.now() + 3600000).toISOString(),
        proof_url: proof,
        summary: "Fixture product",
        items: [
          {
            id: 1,
            product_name: "Fixture product",
            product_image: "https://example.com/product.jpg",
            quantity: 1,
            subtotal: 30,
          },
        ],
      });
      try {
        const host = await mount(<ManualPayment orderId={1} />);
        expect(host.querySelector('a[href^="https://wa.me/"]')).toBeNull();
        const buttons = [...host.querySelectorAll<HTMLButtonElement>('button[aria-label^="Copy"]')];
        expect(buttons).toHaveLength(7);
        writeText.mockRejectedValueOnce(new Error("Clipboard denied"));
        await act(async () => {
          buttons[0]?.click();
        });
        expect(host.textContent).toContain("Copy failed");
        expect(popup).not.toHaveBeenCalled();
        writeText.mockClear();

        vi.useFakeTimers();
        for (const button of buttons)
          await act(async () => {
            button.click();
          });
        expect(writeText.mock.calls.map((call) => call[0])).toEqual([
          "100",
          "101",
          "102",
          "103",
          "104",
          "105",
          "106",
        ]);
        const url = new URL(
          host.querySelector<HTMLAnchorElement>('a[href^="https://wa.me/"]')!.href,
        );
        if (proof) expect(url.searchParams.get("text")?.split("\n").at(-1)).toBe(proof);
        else expect(url.searchParams.get("text")).not.toContain("Payment proof form");
        expect(url.searchParams.get("text")).toContain("I am paying for");
        expect(url.searchParams.get("text")).toContain("Fixture bank · 106");
        expect(url.searchParams.get("text")).toContain("https://example.com/product.jpg");
        expect(popup).not.toHaveBeenCalled();
        expect(host.textContent).toContain("Opening WhatsApp");
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1500);
        });
        expect(popup).toHaveBeenCalledWith(url.href, "_self");
        expect(url.searchParams.get("text")).toContain("Fixture product");
        mock.context.mockResolvedValue({
          ...context,
          deadline: new Date(Date.now() + 3600000).toISOString(),
          submissions: [
            {
              id: "proof",
              status: "pending_review",
              whatsapp_url: "https://wa.me/265991234567?text=submitted",
            },
          ],
        });
        await act(async () => {
          await paymentClient.invalidateQueries({ queryKey: ["payment-context", 1] });
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1);
        });
        expect(host.textContent).toContain("Send proof on WhatsApp");
        expect(host.querySelector<HTMLAnchorElement>('a[href*="text=submitted"]')?.href).toBe(
          "https://wa.me/265991234567?text=submitted",
        );
      } finally {
        vi.useRealTimers();
        clipboard.mockRestore();
        popup.mockRestore();
      }
    },
  );
  it("does not request location on render and preserves manual entry when maps are unconfigured", async () => {
    await import("./AddressMap");
    mock.request.mockResolvedValue({ maps: { key: null } });
    const onChange = vi.fn();
    const host = await mount(
      <AddressLocation
        value={{
          label: "Home",
          recipient: "",
          phone: "",
          city: "",
          area: "",
          street: "",
          notes: "",
        }}
        onChange={onChange}
      />,
    );
    expect(mock.request).not.toHaveBeenCalled();
    await act(async () => {
      host.querySelector("button")?.click();
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    await vi.waitFor(
      async () => {
        await act(async () => {});
        expect(host.textContent).toContain("enter your address below");
      },
      { timeout: 3000 },
    );
    expect(onChange).not.toHaveBeenCalled();
  });
});
