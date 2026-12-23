import { Link } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { formatMwk } from "@/data/catalog";
import type { ApiOrder } from "@/integrations/techaven/types";

const paymentLabels: Record<string, string> = {
  pending: "Unpaid",
  unpaid: "Unpaid",
  failed: "Failed",
  paid: "Paid",
  pending_review: "Awaiting review",
  refunded: "Refunded",
  approved: "Approved",
  rejected: "Rejected",
};
function statusLabel(value: string) {
  return value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}
export function OrderStatuses({ order }: { order: ApiOrder }) {
  return (
    <div className="flex flex-wrap gap-2" aria-label="Order and payment status">
      <span className="rounded-full bg-stage px-3 py-1 text-xs font-semibold">
        {statusLabel(order.status)}
      </span>
      <span
        className={`rounded-full px-3 py-1 text-xs font-semibold ${order.payment_status === "paid" ? "bg-success-soft" : order.payment_status === "failed" ? "bg-danger-soft" : "bg-info-soft"}`}
      >
        {paymentLabels[order.payment_status ?? "unpaid"] ??
          statusLabel(order.payment_status ?? "unpaid")}
      </span>
    </div>
  );
}
export function OrderDate({ date }: { date?: string }) {
  return (
    <>
      {date
        ? new Date(date).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "\u2014"}
    </>
  );
}
export function AllOrdersLink() {
  return (
    <Link
      to="/account/orders"
      className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"
    >
      <Icon name="alt-arrow-left-linear" size={18} />
      All orders
    </Link>
  );
}
export function OrderSummary({ order }: { order: ApiOrder }) {
  const ref = String(order.order_number ?? order.reference ?? order.id);
  const count = order.items?.length ?? 0;
  const awaitingPayment =
    order.status !== "cancelled" && ["pending", "unpaid"].includes(order.payment_status ?? "");
  return (
    <li className="rounded-xl border border-border bg-surface p-4 md:p-6" data-order-summary>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-bold [overflow-wrap:anywhere]">{ref}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            <OrderDate date={order.created_at} /> {"\u00b7"} {count} item{count === 1 ? "" : "s"}
          </p>
        </div>
        <p className="text-right text-sm font-bold tabular-nums sm:text-lg">
          {order.total != null ? formatMwk(Number(order.total)) : "\u2014"}
        </p>
      </div>
      <div className="mt-4">
        <OrderStatuses order={order} />
      </div>
      <Link
        to="/orders/$reference"
        params={{ reference: String(order.id) }}
        {...(order.payment_method === "bank-transfer" ? { hash: "payment-proof" } : {})}
        className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"
      >
        {awaitingPayment && order.payment_method === "bank-transfer"
          ? "Payment details"
          : "View order"}
        <Icon name="arrow-right-linear" size={18} />
      </Link>
    </li>
  );
}
