import { X } from "lucide-react";

import { useHistorialActividad } from "../../comercial.hooks";
import type { ActividadComercial } from "../../comercial.types";
import LineaTiempo from "../LineaTiempo";

export default function HistorialActividadModal({ actividad, onClose }: { actividad: ActividadComercial; onClose: () => void }) {
  const { data = [], isLoading, isError } = useHistorialActividad(actividad.id);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="historial-actividad" className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="historial-actividad" className="text-base font-bold text-foreground">Historial de la actividad</h2>
            <p className="mt-0.5 break-words text-sm text-muted-foreground">{actividad.descripcion}</p>
          </div>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="rounded p-1.5 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button>
        </header>
        <div className="min-h-0 overflow-y-auto"><LineaTiempo eventos={data} cargando={isLoading} error={isError} /></div>
      </section>
    </div>
  );
}
