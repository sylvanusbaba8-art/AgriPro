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
    <div className={cn("animate-rise min-w-0 rounded-xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-start justify-between gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <span className="min-w-0 break-words">{label}</span>
        {icon ? <span className={cn("shrink-0 [&_svg]:size-4", toneClass)}>{icon}</span> : null}
      </div>
      <div className={cn("mt-2 whitespace-normal break-words font-display text-lg font-bold num [overflow-wrap:anywhere] min-[380px]:text-xl sm:text-2xl", toneClass)}>{value}</div>
      {hint ? <div className="mt-1 break-words text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}
