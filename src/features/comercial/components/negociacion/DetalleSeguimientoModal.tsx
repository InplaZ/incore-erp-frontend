import type { ReactNode } from "react";
import { X } from "lucide-react";

import { diaCorto, horaDe } from "../../agenda.model";
import type { ActividadComercial, OfertaNegociacion } from "../../comercial.types";
import { getActividadIcon, getActividadTipoLabel } from "../../utils/comercial.formatters";
import ActividadMenu from "../actividades/ActividadMenu";
import IdasYVueltas from "./IdasYVueltas";

/** Todo lo de una oferta en seguimiento: lo que falta hacer y la conversación con el cliente. */
export default function DetalleSeguimientoModal({ oferta, pendientes, ahora, acciones, onClose, onEditar, onCancelada }: {
  oferta: OfertaNegociacion;
  /** Actividades abiertas de esta oferta, de la más próxima a la más lejana. */
  pendientes: ActividadComercial[];
  ahora: Date;
  acciones: ReactNode;
  onClose: () => void;
  onEditar: (actividad: ActividadComercial) => void;
  onCancelada: (actividad: ActividadComercial) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5">
      <section role="dialog" aria-modal="true" aria-labelledby="seguimiento-titulo" className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="seguimiento-titulo" className="break-words text-base font-bold text-foreground">{oferta.cliente} · {oferta.numero}</h2>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{oferta.descripcion}</p>
          </div>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="rounded p-1.5 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button>
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {pendientes.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-foreground">Por hacer ({pendientes.length})</h3>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {pendientes.map((actividad) => {
                  const Icono = getActividadIcon(actividad.tipo);
                  const fecha = new Date(actividad.fecha_programada);
                  return (
                    <li key={actividad.id} className="flex items-center gap-3 py-2 pl-3 pr-2 text-sm">
                      <Icono className="h-4 w-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 break-words text-foreground">
                        <span className="font-medium">{getActividadTipoLabel(actividad.tipo)}</span> · {actividad.descripcion}
                      </span>
                      <span className={`shrink-0 text-xs ${fecha < ahora ? "font-medium text-destructive" : "text-muted-foreground"}`}>{diaCorto(fecha, ahora)}, {horaDe(fecha)}</span>
                      {oferta.gestiona && <ActividadMenu actividad={actividad} onEdit={() => onEditar(actividad)} onCancelada={onCancelada} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-foreground">Conversación</h3>
            <IdasYVueltas movimientos={oferta.movimientos} />
          </div>
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border px-5 py-3">{acciones}</footer>
      </section>
    </div>
  );
}
