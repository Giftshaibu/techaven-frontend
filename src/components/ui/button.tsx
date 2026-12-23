import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none relative focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-brand-700 hover:text-white active:bg-brand-800 active:text-white",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80",
        outline:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground active:bg-brand-100 active:text-brand-800",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground active:bg-brand-100 active:text-brand-800",
        ghost:
          "hover:bg-accent hover:text-accent-foreground active:bg-brand-100 active:text-brand-800",
        link: "text-brand-700 underline-offset-4 hover:underline hover:text-brand-700 active:text-brand-800",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 md:min-h-9 px-3 py-2 text-xs",
        lg: "min-h-12 px-6 py-2",
        icon: "min-h-11 w-11 min-w-11 shrink-0 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size }),
          loading &&
            "!text-transparent [&>*]:opacity-0 after:absolute after:size-4 after:rounded-full after:border-2 after:border-current after:border-t-transparent after:animate-spin motion-reduce:after:animate-none after:text-foreground",
          loading &&
            (!variant || variant == "default" || variant == "destructive") &&
            "after:text-white",
          className,
        )}
        ref={ref}
        {...props}
        aria-busy={loading || props["aria-busy"]}
        disabled={disabled || loading}
        aria-disabled={asChild && (disabled || loading) ? true : props["aria-disabled"]}
        onClickCapture={(event) => {
          if (disabled || loading) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          props.onClickCapture?.(event);
        }}
        onClick={(event) => {
          if (disabled || loading) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          props.onClick?.(event);
        }}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
