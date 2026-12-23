import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { ImageStage } from "@/components/ImageStage";
import { formatMwk } from "@/data/catalog";
import { useComparedProducts, useCompareSelection } from "@/lib/compare";

export function CompareBar() {
  const { selected, remove, replaceAll } = useCompareSelection();
  const chosen = useComparedProducts(selected, replaceAll);

  if (chosen.length < 2) return null;

  return (
    <>
      <div aria-hidden="true" className="h-40 sm:h-28" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
        <div className="mx-auto grid max-w-[1440px] gap-3 sm:flex sm:items-center">
          <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 sm:flex">
            {chosen.map((product) => (
              <div
                key={product.slug}
                className="flex min-w-0 items-center gap-1 rounded-xl bg-stage px-1 py-1.5 sm:gap-2 sm:px-2"
              >
                <ImageStage
                  category={product.category}
                  src={"imageUrl" in product ? (product.imageUrl as string) : undefined}
                  className="h-8 w-8 shrink-0 rounded-lg sm:h-9 sm:w-9"
                />
                <div className="hidden min-w-0 max-w-[150px] md:block">
                  <p className="truncate text-xs font-semibold text-ink-800">{product.name}</p>
                  <p className="text-[11px] text-muted-foreground">{formatMwk(product.price)}</p>
                </div>
                <IconButton
                  onClick={() => remove(product.slug)}
                  label={`Remove ${product.name} from compare`}
                  icon="close-circle-linear"
                />
              </div>
            ))}
          </div>
          <Button asChild className="w-full shrink-0 sm:w-auto">
            <Link to="/compare">
              Compare
              <Icon name="alt-arrow-right-linear" className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </>
  );
}
