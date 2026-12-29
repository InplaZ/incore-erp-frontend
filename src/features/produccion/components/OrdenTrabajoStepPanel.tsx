import type { ReactNode } from "react";
import { Factory, Printer, Scissors, type LucideIcon } from "lucide-react";

type Props = {
  stepNumber: number;
  title: string;
  description: string;
  children: ReactNode;
};

function getAreaIcon(title: string): LucideIcon {
  const normalized = title.toLowerCase();

  if (normalized.includes("flexografía") || normalized.includes("flexografia")) {
    return Printer;
  }

  if (normalized.includes("confección") || normalized.includes("confeccion")) {
    return Scissors;
  }

  return Factory;
}

export default function OrdenTrabajoStepPanel({
  stepNumber,
  title,
  description,
  children,
}: Props) {
  const AreaIcon = getAreaIcon(title);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-300 bg-card shadow-sm dark:border-border">
      <div className="flex items-center gap-2.5 border-b border-blue-200 bg-blue-100 px-3 py-1.5 dark:border-border dark:bg-sidebar/40">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sidebar text-sidebar-foreground">
          <AreaIcon className="h-4 w-4" strokeWidth={1.9} />
        </span>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h3 className="text-sm font-bold text-blue-800 dark:text-foreground">
            {title} <span className="ml-1 text-xs font-medium text-muted-foreground">Paso {stepNumber}</span>
          </h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="space-y-3 p-3 sm:p-4">{children}</div>
    </section>
  );
}
