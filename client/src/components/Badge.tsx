import type { ReactNode } from "react";

type Variant = "neutral" | "brand" | "success" | "warning" | "danger";

const variantClasses: Record<Variant, string> = {
  neutral: "bg-neutral-100 text-neutral-700 ring-1 ring-inset ring-neutral-300/60",
  brand: "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-600/20",
  success: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  warning: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
  danger: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20",
};

type Props = {
  variant?: Variant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function Badge({ variant = "neutral", icon, children, className = "" }: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${variantClasses[variant]} ${className}`}
    >
      {icon}
      {children}
    </span>
  );
}
