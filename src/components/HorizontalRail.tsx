import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

export function HorizontalRail({
  children,
  label,
  className,
  desktopClassName,
  desktopControls = false,
  header,
}: {
  children: ReactNode;
  label: string;
  className?: string;
  desktopClassName?: string;
  desktopControls?: boolean;
  header?: ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [canBack, setCanBack] = useState(false);
  const [canForward, setCanForward] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);

  const updateControls = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    setHasOverflow(rail.scrollWidth > rail.clientWidth + 4);
    setCanBack(rail.scrollLeft > 4);
    setCanForward(rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    updateControls();
    const observer = new ResizeObserver(updateControls);
    observer.observe(rail);
    rail.addEventListener("scroll", updateControls, { passive: true });
    return () => {
      observer.disconnect();
      rail.removeEventListener("scroll", updateControls);
    };
  }, [children, updateControls]);

  const scroll = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollBy({
      left: direction * rail.clientWidth * 0.78,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className="relative min-w-0">
      {header || (hasOverflow && desktopControls) ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          {header ? <div className="min-w-0 flex-1 [&>*]:mb-0">{header}</div> : null}
          {hasOverflow && desktopControls ? (
            <div
              className={"ml-auto hidden shrink-0 gap-2 md:flex"}
              aria-label={`${label} controls`}
            >
              <IconButton
                className="min-h-11 min-w-11"
                variant="outline"
                icon="alt-arrow-left-linear"
                onClick={() => scroll(-1)}
                disabled={!canBack}
                label={`Previous ${label}`}
              />
              <IconButton
                className="min-h-11 min-w-11"
                variant="outline"
                icon="alt-arrow-right-linear"
                onClick={() => scroll(1)}
                disabled={!canForward}
                label={`Next ${label}`}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      <div
        ref={railRef}
        role="region"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            scroll(-1);
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            scroll(1);
          }
        }}
        className={cn(
          "order-1 no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 [scroll-padding-inline:0.25rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 md:overflow-visible",
          desktopClassName,
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
