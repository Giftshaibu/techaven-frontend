import { useState } from "react";
import { TechavenLoader } from "@/components/TechavenLoader";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { OrderSummary } from "@/components/OrderSummary";
import { Button } from "@/components/ui/button";
import { getOrders } from "@/integrations/techaven/customer";
import type { ApiOrder } from "@/integrations/techaven/types";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/account/orders")({
  head: () => ({
    meta: [
      { title: "Your orders — Techaven" },
      { name: "description", content: "Every order you've placed on Techaven." },
      { property: "og:title", content: "Your orders — Techaven" },
      { property: "og:description", content: "Every order you've placed on Techaven." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrdersPage,
});

function normalizeOrders(data: Awaited<ReturnType<typeof getOrders>>): ApiOrder[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && "orders" in data && Array.isArray(data.orders)) {
    return data.orders;
  }
  return [];
}

function OrdersPage() {
  const { user } = useAuth();
  const filterKey = `account-order-filters:${user?.id ?? "anon"}`;
  const [filters, setFilters] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(filterKey) ?? "null");
      return { status: String(saved?.status ?? "all"), payment: String(saved?.payment ?? "all") };
    } catch {
      return { status: "all", payment: "all" };
    }
  });
  const { status, payment } = filters;
  function updateFilters(next: typeof filters) {
    setFilters(next);
    try {
      sessionStorage.setItem(filterKey, JSON.stringify(next));
    } catch {
      /* Storage is optional. */
    }
  }
  const resetFilters = () => updateFilters({ status: "all", payment: "all" });

  const orders = useQuery({
    queryKey: ["orders", "list", user?.id ?? "anon"],
    enabled: Boolean(user),
    queryFn: async () => normalizeOrders(await getOrders({ page: 1, limit: 50 })),
  });

  if (orders.isLoading) {
    return <TechavenLoader label="Fetching your orders" minHeight="20rem" />;
  }

  if (orders.isError) {
    return (
      <div role="alert" className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-bold">Orders could not load</h2>
        <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
        <Button variant="outline" className="mt-4" onClick={() => void orders.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!orders.data?.length) {
    return (
      <div className="rounded-3xl bg-surface p-10 text-center">
        <h2 className="text-xl font-bold text-ink-800">No orders yet</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          When you place an order it'll show up here with its full history.
        </p>
        <Link
          to="/deals"
          className="mt-6 inline-flex rounded-lg bg-brand-500 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Shop the deals
        </Link>
      </div>
    );
  }

  const orderStatusOptions = [
    "pending",
    "processing",
    "shipped",
    "delivered",
    "confirmed",
    "cancelled",
  ];
  const matchingOrders = orders.data.filter((order) => {
    const paymentStatus =
      order.payment_status === "pending" ? "unpaid" : (order.payment_status ?? "unpaid");
    return (
      (status === "all" || order.status === status) &&
      (payment === "all" || paymentStatus === payment)
    );
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Orders</h2>
      <p className="text-xs text-muted-foreground">Showing up to 50 recent orders.</p>
      <div className="grid grid-cols-2 gap-3" aria-label="Order filters">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">
          Order status
          <select
            value={status}
            onChange={(event) => updateFilters({ ...filters, status: event.target.value })}
            className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 font-normal capitalize"
          >
            <option value="all">All statuses</option>
            {orderStatusOptions.map((value) => (
              <option key={value} value={value}>
                {value[0]!.toUpperCase() + value.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">
          Payment status
          <select
            value={payment}
            onChange={(event) => updateFilters({ ...filters, payment: event.target.value })}
            className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 font-normal"
          >
            <option value="all">All statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="pending_review">Awaiting review</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </label>
        {(status !== "all" || payment !== "all") && (
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-11 self-end px-2 text-sm underline"
          >
            Reset filters
          </button>
        )}
      </div>
      {matchingOrders.length === 0 ? (
        <p
          role="status"
          className="rounded-xl border border-border bg-surface p-6 text-sm text-muted-foreground"
        >
          No orders match these filters.{" "}
          <Button variant="link" onClick={resetFilters}>
            Reset
          </Button>
        </p>
      ) : (
        <ul className="space-y-4">
          {matchingOrders.map((order) => (
            <OrderSummary key={order.id} order={order} />
          ))}
        </ul>
      )}
    </div>
  );
}
