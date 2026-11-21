import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Tahap } from "@/lib/author-data";

function StageCircle({ stage }: { stage: Tahap }) {
  if (stage.state === "selesai") {
    return (
      <span className="z-10 grid size-8 shrink-0 place-items-center rounded-full bg-success text-white">
        <Check className="size-4" aria-hidden="true" />
      </span>
    );
  }
  if (stage.state === "aktif") {
    return (
      <span className="z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 border-primary bg-background ring-4 ring-primary/15">
        <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 border-border bg-muted">
      <span className="size-2 rounded-full bg-muted-foreground/40" aria-hidden="true" />
    </span>
  );
}

export function TimelineTahap({ stages }: { stages: Tahap[] }) {
  return (
    <div>
      {/* Mobile: vertical */}
      <ol className="md:hidden">
        {stages.map((stage, index) => (
          <li key={stage.label} className="relative flex gap-4 pb-6 last:pb-0">
            {index < stages.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-4 top-8 h-[calc(100%-2rem)] w-0.5",
                  stage.state === "selesai" ? "bg-success" : "bg-border",
                )}
              />
            )}
            <StageCircle stage={stage} />
            <div className="pt-1">
              <p
                className={cn(
                  "text-sm",
                  stage.state === "aktif"
                    ? "font-semibold text-foreground"
                    : stage.state === "selesai"
                      ? "font-medium"
                      : "text-muted-foreground",
                )}
              >
                {stage.label}
              </p>
              {stage.meta && <p className="mt-0.5 text-xs text-muted-foreground">{stage.meta}</p>}
            </div>
          </li>
        ))}
      </ol>
      {/* Desktop: horizontal */}
      <ol className="hidden md:flex">
        {stages.map((stage, index) => (
          <li
            key={stage.label}
            className="relative flex min-w-0 flex-1 flex-col items-center px-1 text-center"
          >
            {index < stages.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-4 left-1/2 -right-1/2 h-0.5",
                  stage.state === "selesai" && stages[index + 1]?.state !== "menunggu"
                    ? "bg-success"
                    : stage.state !== "menunggu"
                      ? "bg-primary/30"
                      : "bg-border",
                )}
              />
            )}
            <StageCircle stage={stage} />
            <p
              className={cn(
                "mt-2 text-xs leading-4",
                stage.state === "aktif"
                  ? "font-semibold text-foreground"
                  : stage.state === "selesai"
                    ? "font-medium text-foreground"
                    : "text-muted-foreground",
              )}
            >
              {stage.label}
            </p>
            {stage.meta && (
              <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{stage.meta}</p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
