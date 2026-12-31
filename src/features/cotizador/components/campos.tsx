import type { InputHTMLAttributes, ReactNode } from "react";

import { cn } from "@/utils";

const CAJA = "mt-1 h-11 w-full rounded-lg border bg-background px-3 text-base font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20";

/** Solo entran cifras, coma y punto: ni letras ni el signo menos. */
export function CampoNumero({ etiqueta, falta, valor, onCambio, ...resto }: {
  etiqueta: string;
  falta?: boolean;
  valor: string;
  onCambio: (valor: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <label className="block min-w-0 text-sm font-semibold text-foreground">
      {etiqueta}
      <input
        {...resto}
        type="text" inputMode="decimal" autoComplete="off" value={valor}
        onChange={(event) => onCambio(event.target.value.replace(/[^\d.,]/g, ""))}
        aria-invalid={falta || undefined}
        className={cn(CAJA, falta ? "border-amber-500 ring-1 ring-amber-500" : "border-border")}
      />
    </label>
  );
}

export function CampoLista({ etiqueta, falta, valor, onCambio, children }: {
  etiqueta: string; falta?: boolean; valor: string; onCambio: (valor: string) => void; children: ReactNode;
}) {
  return (
    <label className="block min-w-0 text-sm font-semibold text-foreground">
      {etiqueta}
      <select aria-label={etiqueta} value={valor} onChange={(event) => onCambio(event.target.value)} aria-invalid={falta || undefined} className={cn(CAJA, falta ? "border-amber-500 ring-1 ring-amber-500" : "border-border")}>{children}</select>
    </label>
  );
}

/** Una sola elección, con todas las opciones a la vista. */
export function Opciones<T extends string | number>({ etiqueta, ocultarEtiqueta, valor, opciones, onCambio, className }: {
  etiqueta: string;
  ocultarEtiqueta?: boolean;
  valor: T;
  opciones: ReadonlyArray<readonly [T, string]>;
  onCambio: (valor: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="min-w-0">
      {!ocultarEtiqueta && <span className="block text-sm font-semibold text-foreground">{etiqueta}</span>}
      <div className={cn("flex flex-wrap gap-2", !ocultarEtiqueta && "mt-1")}>
        {opciones.map(([opcion, texto]) => (
          <button
            key={opcion} type="button" aria-pressed={valor === opcion} onClick={() => onCambio(opcion)}
            className={cn(
              "min-h-11 flex-1 whitespace-nowrap rounded-lg border px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              valor === opcion ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-muted",
              className,
            )}
          >{texto}</button>
        ))}
      </div>
    </div>
  );
}

export function Plegable({ titulo, abierto, onAbrir, children }: { titulo: ReactNode; abierto: boolean; onAbrir: (abierto: boolean) => void; children: ReactNode }) {
  return (
    <details open={abierto} onToggle={(event) => onAbrir(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary/40">{titulo}</summary>
      {children}
    </details>
  );
}
