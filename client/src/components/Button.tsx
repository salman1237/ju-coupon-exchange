import { forwardRef } from "react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useReducedMotion } from "../hooks/useReducedMotion";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variantClasses: Record<Variant, string> = {
  primary: "bg-brand-600 text-white shadow-soft hover:bg-brand-700 disabled:hover:bg-brand-600",
  secondary:
    "bg-white text-neutral-800 border border-neutral-300 shadow-soft hover:bg-neutral-50 disabled:hover:bg-white",
  ghost: "bg-transparent text-neutral-700 hover:bg-neutral-100 disabled:hover:bg-transparent",
  danger: "bg-white text-red-700 border border-red-300 hover:bg-red-50 disabled:hover:bg-white",
};

const sizeClasses: Record<Size, string> = {
  sm: "px-3 py-1.5 text-xs gap-1.5",
  md: "px-4 py-2.5 text-sm gap-2",
  lg: "px-6 py-3.5 text-base gap-2.5",
};

function buttonClasses(variant: Variant, size: Size, className: string) {
  return `inline-flex items-center justify-center rounded-lg font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`;
}

type CommonProps = {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  loading?: boolean;
  children?: ReactNode;
};

type ButtonProps = CommonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "style"> & { href?: undefined };
type LinkProps = CommonProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "style"> & { href: string };

export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps | LinkProps>(function Button(
  { variant = "primary", size = "md", icon, loading, className = "", children, ...rest },
  ref
) {
  const reducedMotion = useReducedMotion();
  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </>
  );

  // framer-motion's event-prop types (onDrag, etc.) collide with native HTML event types when
  // spreading a generic HTMLAttributes rest object — cast at the spread boundary rather than
  // fighting it prop-by-prop; the props we actually pass through (onClick, aria-*, id, ...) are
  // all compatible at runtime.
  if ("href" in rest && rest.href !== undefined) {
    const { href, ...anchorRest } = rest as Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "style">;
    return (
      <motion.a
        ref={ref as React.Ref<HTMLAnchorElement>}
        href={href}
        whileTap={reducedMotion ? undefined : { scale: 0.97 }}
        className={buttonClasses(variant, size, className)}
        {...(anchorRest as Record<string, unknown>)}
      >
        {content}
      </motion.a>
    );
  }

  const { disabled, type, ...buttonRest } = rest as Omit<ButtonHTMLAttributes<HTMLButtonElement>, "style">;
  return (
    <motion.button
      ref={ref as React.Ref<HTMLButtonElement>}
      type={type ?? "button"}
      disabled={disabled || loading}
      whileTap={reducedMotion || disabled || loading ? undefined : { scale: 0.97 }}
      className={buttonClasses(variant, size, className)}
      {...(buttonRest as Record<string, unknown>)}
    >
      {content}
    </motion.button>
  );
});
