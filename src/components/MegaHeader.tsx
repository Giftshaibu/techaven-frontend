import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ImageStage } from "@/components/ImageStage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type MegaAction = { label: string; to: string; params?: Record<string, string> };
export type MegaMedia = { src: string; alt: string; position?: string };

/**
 * Reusable mega commerce header for categories, shops, catalogs and campaigns.
 * Product stages crop at the right edge so the section reads larger than the viewport.
 */
export function MegaHeader({
  eyebrow,
  title,
  support,
  actions = [],
  stages = [],
  media = [],
  tone = "brand-soft",
  editorial = false,
  aside,
}: {
  eyebrow?: ReactNode;
  title: string;
  support?: string;
  actions?: MegaAction[];
  stages?: string[];
  media?: MegaMedia[];
  tone?: "brand-soft" | "dark" | "neutral" | "brand";
  editorial?: boolean;
  aside?: ReactNode;
}) {
  const dark = tone === "dark" || tone === "brand";

  return (
    <section
      className={cn(
        "relative overflow-hidden",
        tone === "brand-soft" && "bg-brand-100",
        tone === "neutral" && "bg-stage",
        tone === "dark" && "bg-ink-900 text-white",
        tone === "brand" && "bg-brand-500 text-white",
      )}
    >
      <div className="shell grid items-center gap-8 py-12 md:py-16 lg:grid-cols-[1.05fr_1fr] lg:py-20">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {eyebrow ? (
            <p
              className={cn(
                "mb-3 text-sm font-semibold tracking-normal",
                dark ? "text-white/70" : "text-brand-700",
              )}
            >
              {eyebrow}
            </p>
          ) : null}

          <h1
            className={cn(
              "max-w-2xl leading-[1.05]",
              editorial
                ? "font-editorial text-4xl md:text-6xl"
                : "text-4xl font-extrabold tracking-tight md:text-6xl",
              dark ? "text-white" : "text-ink-800",
            )}
          >
            {title}
          </h1>

          {support ? (
            <p
              className={cn(
                "mt-4 max-w-xl text-[15px] md:text-lg",
                dark ? "text-white/80" : "text-ink-800/70",
              )}
            >
              {support}
            </p>
          ) : null}

          {aside}

          {actions.length ? (
            <div
              className={cn(
                "mt-7 grid gap-3 sm:flex sm:flex-wrap",
                actions.length === 2 ? "grid-cols-2" : "grid-cols-1",
              )}
            >
              {actions.map((action, i) => (
                <Button
                  asChild
                  key={action.label}
                  variant={i === 0 ? "default" : "outline"}
                  className={cn(
                    "min-w-0 whitespace-normal",
                    actions.length === 2 && "max-sm:w-full",
                    i === 0 && dark && "bg-surface text-ink-900 hover:bg-neutral-200",
                    i > 0 &&
                      dark &&
                      "border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white",
                  )}
                >
                  <Link
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    to={action.to as any}
                    params={action.params as never}
                  >
                    {action.label}
                  </Link>
                </Button>
              ))}
            </div>
          ) : null}
        </div>

        {stages.length || media.length ? (
          <div className="relative">
            <div className="flex min-w-0 items-end gap-4">
              {(media.length ? media : stages.map((category) => ({ category, src: "", alt: "" })))
                .slice(0, 3)
                .map((item, i) => (
                  <ImageStage
                    key={`${"category" in item ? item.category : item.src}-${i}`}
                    category={"category" in item ? item.category : stages[i]}
                    src={item.src || undefined}
                    alt={item.alt}
                    position={"position" in item ? item.position : undefined}
                    priority={i === 0}
                    fit="cover"
                    sizes={
                      media.length === 1
                        ? "(max-width: 1023px) 100vw, 50vw"
                        : "(max-width: 767px) 80vw, 28vw"
                    }
                    ratio={media.length === 1 ? "wide" : i === 0 ? "portrait" : "square"}
                    tone="white"
                    className={cn(
                      "flex-1 rounded-2xl",
                      media.length !== 1 && "max-h-[220px] md:max-h-none",
                      i === 0 && "z-10 lg:scale-105",
                      i === 1 && "hidden sm:flex",
                      i === 2 && "hidden xl:flex",
                    )}
                  />
                ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
