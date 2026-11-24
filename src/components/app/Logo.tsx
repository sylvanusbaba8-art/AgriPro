import { Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="grid size-9 place-items-center rounded-lg bg-harvest text-primary-foreground shadow-glow">
        <Sprout className="size-5" />
      </span>
      {showText ? (
        <span className="font-display text-lg font-extrabold leading-none tracking-tight">
          AgriRecouvrement <span className="text-primary">Pro</span>
        </span>
      ) : null}
    </span>
  );
}
