import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "primary" | "success" | "danger" | "warning";
  className?: string;
}) {
  const toneClass = {
    default: "text-foreground",
    primary: "text-primary",
    success: "text-success",
    danger: "text-destructive",
    warning: "text-warning",
  }[tone];
  return (
    <div className={cn("animate-rise rounded-xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <span>{label}</span>
        {icon ? <span className={cn("[&_svg]:size-4", toneClass)}>{icon}</span> : null}
      </div>
      <div className={cn("mt-2 font-display text-xl font-bold num sm:text-2xl", toneClass)}>{value}</div>
      {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}
