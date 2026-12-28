import { Ban, CircleCheck, CircleX, Hourglass, Inbox, MessagesSquare, MessageSquareOff, type LucideIcon } from "lucide-react";

export type EstadoResumen = { codigo: string; label: string; className: string; cantidad: number; detalle: string };

const ICONOS: Record<string, LucideIcon> = {
  recibida: Inbox, negociacion: MessagesSquare, esperando: Hourglass,
  confirmada: CircleCheck, rechazada: CircleX, cerrada: MessageSquareOff, otras: Ban,
};

/** Ofertas por estado: primero las que necesitan trabajo y, más discretas, las ya cerradas. Cada tarjeta filtra la lista. */
export default function ResumenOfertas({ enCurso, importeEnCurso, cerradas, elegido, cargando, onElegir }: {
  enCurso: EstadoResumen[];
  importeEnCurso: string;
  cerradas: EstadoResumen[];
  elegido: string;
  cargando: boolean;
  onElegir: (codigo: string) => void;
}) {
  const total = (estados: EstadoResumen[]) => (cargando ? "–" : estados.reduce((suma, estado) => suma + estado.cantidad, 0));

  const tarjeta = (estado: EstadoResumen, grande: boolean) => {
    const Icono = ICONOS[estado.codigo] ?? Inbox;
    const activa = estado.codigo === elegido;
    const cantidad = cargando ? "–" : estado.cantidad;
    const icono = <span aria-hidden="true" className={`shrink-0 items-center justify-center rounded-lg ${grande ? "flex h-8 w-8" : "hidden h-7 w-7 sm:flex"} ${estado.className}`}><Icono className="h-4 w-4" /></span>;
    return (
      <button
        key={estado.codigo}
        type="button"
        aria-pressed={activa}
        // Volver a tocar la elegida quita el filtro.
        onClick={() => onElegir(activa ? "" : estado.codigo)}
        title={estado.codigo === "confirmada" ? "Importe de las ofertas con aceptación registrada" : undefined}
        className={`min-w-0 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${grande ? "p-3.5" : "flex items-center gap-2.5 px-3 py-2"} ${activa ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card hover:border-primary/50 hover:bg-secondary/40"}`}
      >
        {grande ? <>
          <span className="block truncate text-sm font-medium text-foreground">{estado.label}</span>
          <span className="my-0.5 flex items-center justify-between gap-2 text-2xl font-bold leading-8 tabular-nums text-foreground">{cantidad}{icono}</span>
          <span className="block truncate text-xs text-muted-foreground" title={estado.detalle}>{cargando ? "Cargando…" : estado.detalle}</span>
        </> : <>
          {icono}
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2 text-sm font-medium text-foreground"><span className="truncate">{estado.label}</span><span className="font-bold tabular-nums">{cantidad}</span></span>
            <span className="block truncate text-xs text-muted-foreground" title={estado.detalle}>{cargando ? "Cargando…" : estado.detalle}</span>
          </span>
        </>}
      </button>
    );
  };

  return (
    <div className="grid gap-x-5 gap-y-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section role="group" aria-label="Ofertas en curso" className="flex flex-col">
        <h2 className="mb-2 flex items-baseline justify-between gap-3 text-sm font-semibold text-foreground"><span>En curso · {total(enCurso)}</span>{!cargando && <span className="font-medium text-muted-foreground">{importeEnCurso}</span>}</h2>
        <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3">{enCurso.map((estado) => tarjeta(estado, true))}</div>
      </section>
      <section role="group" aria-label="Ofertas cerradas" className="flex flex-col">
        <h2 className="mb-2 text-sm font-semibold text-foreground">Cerradas · {total(cerradas)}</h2>
        <div className="grid flex-1 grid-cols-2 gap-2">{cerradas.map((estado) => tarjeta(estado, false))}</div>
      </section>
    </div>
  );
}
