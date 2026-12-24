import { useState } from "react";
import { Ban, Clock3, Info, X } from "lucide-react";
import { Link } from "react-router-dom";

import type { CierreOferta } from "../../comercial.types";
import { formatDateTime } from "../../utils/comercial.formatters";

const TITULOS: Record<CierreOferta["tipo"], string> = {
  rechazo: "El cliente rechazó la oferta",
  automatico: "Se cerró por falta de respuesta",
  manual: "La ejecutiva cerró la oferta",
};
export const ETIQUETA_CIERRE: Record<CierreOferta["tipo"], string> = {
  rechazo: "Rechazada",
  automatico: "Cerrada por tiempo",
  manual: "Cerrada",
};

/** Por qué terminó una oferta: el motivo, lo que se anotó, cuándo y quién. */
export function DetalleCierre({ cierre }: { cierre: CierreOferta }) {
  const Icono = cierre.tipo === "automatico" ? Clock3 : Ban;
  return (
    <div className="space-y-3 text-left">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icono className="h-4 w-4 shrink-0 text-destructive" />{TITULOS[cierre.tipo]}
      </p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">Motivo</dt>
        <dd className="font-medium text-foreground">{cierre.motivo}</dd>
        {cierre.detalle && <>
          <dt className="text-muted-foreground">Detalle</dt>
          <dd className="whitespace-pre-wrap break-words text-foreground">{cierre.detalle}</dd>
        </>}
        <dt className="text-muted-foreground">Fecha</dt>
        <dd className="text-foreground">{formatDateTime(cierre.fecha)}</dd>
        <dt className="text-muted-foreground">Registrado por</dt>
        <dd className="text-foreground">{cierre.usuario ?? "El sistema, automáticamente"}</dd>
      </dl>
    </div>
  );
}

/** Etiqueta de una oferta terminada; al tocarla explica por qué. */
export default function MotivoCierre({ cierre, oferta, solicitudId, className }: {
  cierre: CierreOferta;
  oferta: string;
  /** Si se indica, la ventana ofrece abrir la oferta. */
  solicitudId?: number;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        title="Ver por qué"
        className={className ?? "inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/20"}
      >
        {ETIQUETA_CIERRE[cierre.tipo]}<Info className="h-3 w-3 shrink-0" aria-label="Ver por qué" />
      </button>
      {abierto && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setAbierto(false); }}>
          <section role="dialog" aria-modal="true" aria-label={`Por qué terminó ${oferta}`} className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl">
            <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <h2 className="text-base font-bold text-foreground">{oferta}</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setAbierto(false)} className="rounded p-1.5 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button>
            </header>
            <div className="px-5 py-4"><DetalleCierre cierre={cierre} /></div>
            {solicitudId && (
              <footer className="flex justify-end border-t border-border px-5 py-3">
                <Link to={`/requerimientos/${solicitudId}`} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Ver oferta</Link>
              </footer>
            )}
          </section>
        </div>
      )}
    </>
  );
}
