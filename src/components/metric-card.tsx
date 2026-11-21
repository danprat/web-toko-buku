import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type MetricCardProps = {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "warning";
  to?: string;
};

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  to,
}: MetricCardProps) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        {Icon && (
          <Icon
            className={cn("size-4", tone === "warning" ? "text-warning" : "text-primary")}
            aria-hidden="true"
          />
        )}
      </div>
      <p
        className={cn(
          "mt-2 text-2xl font-semibold tabular-nums sm:text-3xl",
          tone === "warning" && "text-warning",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="block border border-border bg-background p-4 transition-colors hover:border-primary sm:p-5"
      >
        {body}
      </Link>
    );
  }

  return <div className="border border-border bg-background p-4 sm:p-5">{body}</div>;
}
