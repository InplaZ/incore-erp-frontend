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
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 border-b border-border bg-blue-100/70 px-4 py-2.5 dark:bg-sidebar/40 sm:px-5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar text-sidebar-foreground">
          <AreaIcon className="h-4 w-4" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold text-sidebar dark:text-foreground">
            {title} <span className="ml-1 text-xs font-medium text-muted-foreground">Paso {stepNumber}</span>
          </h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}
