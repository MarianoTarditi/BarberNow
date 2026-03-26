import type { PropsWithChildren } from "react";

type CardProps = PropsWithChildren<{
  className?: string;
  interactive?: boolean;
  active?: boolean;
  onClick?: () => void;
}>;

export function Card({
  className = "",
  interactive = false,
  active = false,
  onClick,
  children,
}: CardProps) {
  const classes = [
    "card",
    interactive ? "card--interactive" : "",
    active ? "is-active" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (interactive) {
    return (
      <button type="button" className={classes} onClick={onClick}>
        {children}
      </button>
    );
  }

  return <section className={classes}>{children}</section>;
}
