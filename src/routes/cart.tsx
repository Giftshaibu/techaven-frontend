import { buttonVariants } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useShopsTabVisible } from "@/lib/techaven-hooks";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { ImageStage } from "@/components/ImageStage";
import { formatMwk } from "@/data/catalog";
import type { CatalogProduct } from "@/lib/catalog-api";
import { useCart } from "@/lib/cart";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your basket — Techaven" },
      {
        name: "description",
        content: "Review the devices in your Techaven basket before checking out.",
      },
      { property: "og:title", content: "Your basket — Techaven" },
      { property: "og:description", content: "Review the devices in your Techaven basket." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const showShops = useShopsTabVisible();
  const { lines, setQuantity, remove, clear, ready, syncing } = useCart();

  const items = lines
    .map((line) => ({
      line,
      product: line.product as CatalogProduct | undefined,
    }))
    .filter((entry) => entry.product);

  const subtotal = items.reduce((sum, i) => sum + (i.product?.price ?? 0) * i.line.quantity, 0);
  const delivery = 0; // The orders API charges no delivery fee.

  return (
    <section className="shell py-10 md:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink-800 md:text-4xl">
        Your basket
      </h1>
      {syncing ? (
        <p className="mt-2 text-xs text-muted-foreground">Syncing with your account…</p>
      ) : null}

      {!ready ? (
        <p className="mt-6 text-sm text-muted-foreground">Loading your basket…</p>
      ) : !items.length ? (
        <div className="mt-8 rounded-3xl bg-surface p-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-stage text-ink-800">
            <Icon name="cart-large-2-linear" className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-xl font-bold text-ink-800">Nothing here yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Browse the shops and add a device to get started.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link to="/deals" className={buttonVariants({ className: "w-full" })}>
              Shop the deals
            </Link>
            {showShops ? (
              <Link
                to="/shops"
                className={buttonVariants({ variant: "outline", className: "w-full" })}
              >
                Browse shops
              </Link>
            ) : (
              <Link
                to="/products"
                className={buttonVariants({ variant: "outline", className: "w-full" })}
              >
                Browse products
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <ul className="divide-y divide-border rounded-3xl bg-surface px-6">
            {items.map(({ line, product }) => (
              <li key={line.listingId} className="flex gap-4 py-5">
                <div className="w-24 shrink-0">
                  <ImageStage
                    category={product!.category}
                    src={product!.imageUrl}
                    alt={product!.name}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    to="/product/$slug"
                    params={{ slug: line.slug }}
                    search={{ listing: line.listingId }}
                    className="font-semibold text-ink-800 hover:underline"
                  >
                    {product!.name}
                  </Link>
                  <p className="mt-1 text-sm font-bold text-ink-800">{formatMwk(product!.price)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <div
                      className="inline-flex items-center rounded-lg border border-border"
                      aria-label={`Quantity for ${product!.name}`}
                    >
                      <IconButton
                        icon="minus-circle-linear"
                        label={`Decrease quantity of ${product!.name}`}
                        disabled={line.quantity <= 1 || syncing}
                        onClick={() =>
                          void setQuantity(line.listingId, Math.max(1, line.quantity - 1))
                        }
                      />
                      <span className="min-w-8 text-center text-sm tabular-nums" aria-live="polite">
                        {line.quantity}
                      </span>
                      <IconButton
                        icon="add-circle-linear"
                        label={`Increase quantity of ${product!.name}`}
                        disabled={syncing || product!.inStock === false}
                        onClick={() => void setQuantity(line.listingId, line.quantity + 1)}
                      />
                    </div>
                    <IconButton
                      icon="trash-bin-trash-linear"
                      label={`Remove ${product!.name}`}
                      className="text-destructive"
                      onClick={() => void remove(line.listingId)}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <aside className="h-fit rounded-3xl bg-surface p-6">
            <h2 className="text-lg font-bold text-ink-800">Summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-semibold">{formatMwk(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Est. delivery</dt>
                <dd className="font-semibold">{delivery === 0 ? "Free" : formatMwk(delivery)}</dd>
              </div>
            </dl>
            <Link
              to="/checkout"
              className={buttonVariants({ size: "lg", className: "mt-6 w-full" })}
            >
              Checkout
            </Link>
            <button
              type="button"
              onClick={() => void clear()}
              className="mt-3 w-full text-sm font-semibold text-muted-foreground hover:text-ink-800"
            >
              Clear basket
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}
