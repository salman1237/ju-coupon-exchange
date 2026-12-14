import type { HTMLAttributes, ReactNode } from "react";

type Props = HTMLAttributes<HTMLDivElement> & {
  interactive?: boolean;
  children?: ReactNode;
};

export function Card({ interactive, className = "", children, ...rest }: Props) {
  return (
    <div
      className={`rounded-2xl border border-neutral-200/70 bg-white shadow-card ${
        interactive ? "transition duration-200 hover:-translate-y-0.5 hover:shadow-card-hover" : ""
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
