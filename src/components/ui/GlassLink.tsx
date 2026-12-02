import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

type GlassLinkProps = Omit<ComponentProps<typeof Link>, "children"> & {
  children: ReactNode;
  /** `filled` for the page's primary action, as glisse's filled Button. */
  variant?: "glass" | "filled";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
};

/**
 * A link that looks like a glisse Button. glisse's Button renders a <button>, and
 * a button can't sit inside a link, so this borrows glisse's own button classes
 * on the <a> itself: same glass, size and filled accent, real link semantics.
 */
export function GlassLink({
  variant = "glass",
  size = "md",
  icon,
  className,
  children,
  ...props
}: GlassLinkProps) {
  return (
    <Link
      {...props}
      className={cn("lg-glass lg-button no-underline", className)}
      data-variant={variant}
      data-size={size}
      data-icon={icon ? "" : undefined}
    >
      {icon}
      <span>{children}</span>
    </Link>
  );
}
