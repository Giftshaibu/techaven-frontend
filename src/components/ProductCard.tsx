import { IconButton } from "@/components/ui/icon-button";
import { Link, useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { ImageStage } from "@/components/ImageStage";
import { discountPercent, formatMwk, type Product } from "@/data/catalog";
import { type CatalogProduct } from "@/lib/catalog-api";
import { useCompareSelection } from "@/lib/compare";
import { useSavedSlugs, useToggleSaved } from "@/lib/saved";
import { cn } from "@/lib/utils";

export function ProductCard({
  product,
  compact = false,
  priority = false,
  fetchPriority,
  compareAction,
}: {
  product: Product | CatalogProduct;
  compact?: boolean;
  priority?: boolean;
  fetchPriority?: "high" | "auto";
  /** Compare picker can retain its selection/search handler in the canonical card. */
  compareAction?: { disabled: boolean; onClick: () => void };
}) {
  const catalogProduct = product as CatalogProduct;
  const discount = discountPercent(product);
  const navigate = useNavigate();
  const listing = catalogProduct.listingId;
  const search = listing ? { listing } : {};
  const { slugs, signedIn } = useSavedSlugs();
  const toggleSaved = useToggleSaved();
  const saved = slugs.includes(product.slug);
  const { toggle, isSelected } = useCompareSelection();
  const compared = isSelected(product.slug);

  return (
    <article data-variant={compact ? "compact" : "default"} className="group relative min-w-0">
      <div className="relative">
        <Link
          to="/product/$slug"
          params={{ slug: product.slug }}
          search={search}
          className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label={product.name}
        >
          <ImageStage
            hidePlaceholderCaption={compact}
            category={product.category}
            src={catalogProduct.imageUrl}
            alt={product.name}
            ratio="square"
            priority={priority}
            fetchPriority={fetchPriority}
            imageClassName="transition-transform duration-300 motion-reduce:transition-none group-hover:scale-[1.025]"
          />
        </Link>

        <div className="absolute right-2 top-2 z-10 flex gap-1.5">
          <IconButton
            label={
              saved ? `Remove ${product.name} from saved` : `Save ${product.name} to your list`
            }
            pressed={saved}
            icon={saved ? "heart-bold" : "heart-linear"}
            disabled={toggleSaved.isPending}
            onClick={() => {
              if (!signedIn) {
                navigate({ to: "/auth", search: { redirect: "/account/saved" } });
                return;
              }
              toggleSaved.mutate({
                slug: product.slug,
                saved,
                ...(catalogProduct.marketplaceDevice
                  ? { deviceId: catalogProduct.apiId }
                  : { productId: catalogProduct.apiId }),
              });
            }}
            className={cn(
              "rounded-full bg-surface/90 hover:text-brand-500",
              saved ? "text-brand-500" : "text-ink-800",
            )}
          />
        </div>
        <IconButton
          label={
            compared ? `Remove ${product.name} from compare` : `Add ${product.name} to compare`
          }
          pressed={compared}
          icon={compared ? "scale-bold" : "scale-linear"}
          disabled={compareAction?.disabled}
          onClick={compareAction?.onClick ?? (() => toggle(product.slug, catalogProduct.listingId))}
          className={cn(
            "absolute bottom-2 right-2 z-10 rounded-full bg-surface/90 hover:text-brand-500",
            compared ? "text-brand-500" : "text-ink-800",
          )}
        />
      </div>

      <div className={cn("mt-3", compact && "mt-2.5")}>
        <h3
          className={cn(
            "line-clamp-2 h-[2.75em] text-[15px] font-semibold leading-snug text-ink-800",
            compact && "text-sm",
          )}
        >
          <Link
            to="/product/$slug"
            params={{ slug: product.slug }}
            search={search}
            className="hover:underline after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {product.name}
          </Link>
        </h3>

        <div className="mt-1 flex h-4 min-w-0 items-center gap-1 text-xs text-muted-foreground">
          {catalogProduct.shopName ? (
            <span className="min-w-0 truncate">From {catalogProduct.shopName}</span>
          ) : null}
          {product.reviews > 0 ? (
            <span className="flex shrink-0 items-center gap-1">
              {catalogProduct.shopName ? <span aria-hidden="true">?</span> : null}
              <Icon name="star-bold" className="h-3.5 w-3.5 text-rating" />
              <span className="font-semibold text-ink-800">{product.rating.toFixed(1)}</span>
              <span>({product.reviews})</span>
            </span>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="max-w-full text-lg font-extrabold tracking-tight text-ink-800 [overflow-wrap:anywhere] sm:text-xl">
            {formatMwk(product.price)}
          </span>
          {product.oldPrice ? (
            <span className="text-xs text-muted-foreground line-through">
              {formatMwk(product.oldPrice)}
            </span>
          ) : null}
        </div>

        {catalogProduct.taxExclusive ? (
          <p className="mt-1.5 text-xs text-muted-foreground">excl. VAT</p>
        ) : null}

        {discount > 0 ? (
          <span className="mt-1.5 inline-block rounded-[6px] bg-ink-900 px-2 py-1 text-[11px] font-bold tracking-wide text-white">
            -{discount}%
          </span>
        ) : null}

        {product.condition !== "New" ? (
          <p className="mt-1.5 inline-block rounded-[6px] bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-ink-800">
            {product.condition}
          </p>
        ) : null}
      </div>
    </article>
  );
}
