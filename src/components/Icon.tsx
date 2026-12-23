import { Icon as IconifyIcon } from "@iconify/react/offline";
import { solarIcons } from "@/lib/solar-icons";

/**
 * Techaven uses the Solar icon set.
 * Pass the bare Solar name, e.g. <Icon name="cart-large-2-linear" />.
 */
export function Icon({
  name,
  className,
  size,
}: {
  name: string;
  className?: string;
  size?: number;
}) {
  const icon = solarIcons[name];
  if (!icon) throw new Error(`Unknown Solar icon: ${name}`);
  return (
    <IconifyIcon
      icon={icon}
      className={className}
      {...(size ? { width: size, height: size } : {})}
      aria-hidden
    />
  );
}
