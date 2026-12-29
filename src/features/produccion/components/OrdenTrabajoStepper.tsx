import { Check, Factory, Printer, Scissors, type LucideIcon } from "lucide-react";
export type OrdenTrabajoStep = {
  id: string;
  label: string;
  description: string;
};

type Props = {
  steps: OrdenTrabajoStep[];
  currentStep: number;
  onStepChange: (index: number) => void;
};

const stepIcons: Record<string, LucideIcon> = {
  extrusion: Factory,
  flexografia: Printer,
  confeccion: Scissors,
};

export default function OrdenTrabajoStepper({
  steps,
  currentStep,
  onStepChange,
}: Props) {
  return (
    <nav aria-label="Progreso de fabricación" className="rounded-xl border border-slate-300 bg-card px-4 py-1.5 dark:border-border">
      <ol className="flex items-center">
        {steps.map((step, index) => {
          const completed = index < currentStep;
          const active = index === currentStep;
          const Icon = stepIcons[step.id] ?? Factory;

          return (
            <li key={step.id} className={`flex min-w-0 items-center ${index > 0 ? "flex-1" : ""}`}>
              {index > 0 && (
                <span aria-hidden="true" className={`mx-3 h-0.5 min-w-4 flex-1 ${completed || active ? "bg-success" : "bg-border"}`} />
              )}
              <button
                type="button"
                disabled={!completed}
                onClick={() => onStepChange(index)}
                aria-current={active ? "step" : undefined}
                aria-label={`Paso ${index + 1}: ${step.label}${completed ? ", volver a este paso" : ""}`}
                title={step.description}
                className="flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary enabled:hover:opacity-80"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                    completed
                      ? "border-success bg-success text-success-foreground"
                      : active
                        ? "border-sidebar bg-sidebar text-sidebar-foreground"
                        : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {completed ? <Check className="h-4 w-4" strokeWidth={2.5} /> : <Icon className="h-4 w-4" strokeWidth={1.9} />}
                </span>
                <span
                  className={`truncate text-sm ${active ? "font-semibold text-sidebar dark:text-foreground" : completed ? "hidden font-medium text-foreground sm:inline" : "hidden text-muted-foreground sm:inline"}`}
                >
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
