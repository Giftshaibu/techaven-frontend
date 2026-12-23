import * as React from "react";
import { Button, type ButtonProps } from "./button";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";

export interface IconButtonProps extends Omit<
  ButtonProps,
  "children" | "size" | "asChild" | "aria-label" | "title"
> {
  label: string;
  icon: string;
  pressed?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, icon, pressed, variant = "ghost", type = "button", className, ...props }, ref) => {
    if (!label.trim()) throw new Error("IconButton requires a non-empty label");
    return (
      <Button
        {...props}
        ref={ref}
        type={type}
        variant={variant}
        size="icon"
        className={cn("aria-pressed:bg-accent aria-pressed:text-accent-foreground", className)}
        aria-label={label}
        title={label}
        aria-pressed={pressed}
      >
        <Icon name={icon} size={20} className="!size-5" />
      </Button>
    );
  },
);
IconButton.displayName = "IconButton";
