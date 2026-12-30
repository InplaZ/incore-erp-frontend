import { Check } from "lucide-react";

import { ETAPAS, etapaActual, PASOS } from "../reclamos.model";
import type { Reclamo } from "../reclamos.types";

/** En qué punto del recorrido está. No se muestra si terminó sin completarlo. */
export default function EtapasReclamo({ reclamo: { estado, turno } }: { reclamo: Reclamo }) {
  const deEstado = etapaActual(estado);
  // Con la investigación concluida ya toca la solución, aunque el estado cambie recién al proponerla.
  const actual = turno?.paso === "proponer" ? ETAPAS.findIndex((etapa) => etapa.valor === PASOS.proponer.etapa) : deEstado;
  if (actual < 0) return null;
  const cerrado = estado === "cerrado";
  return (
    <ol aria-label="Etapas del reclamo" className="flex overflow-x-auto rounded-xl border border-border bg-card px-4 py-3">
      {ETAPAS.map((etapa, indice) => {
        const hecha = indice < actual || cerrado;
        const enCurso = indice === actual && !cerrado;
        return (
          <li key={etapa.valor} aria-current={enCurso ? "step" : undefined} className="flex min-w-max flex-1 items-center gap-2 last:flex-none">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${hecha ? "bg-emerald-600 text-white" : enCurso ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
              {hecha ? <Check className="h-4 w-4" /> : indice + 1}
            </span>
            <span className={`text-sm ${enCurso ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{etapa.nombre}</span>
            {indice < ETAPAS.length - 1 && <span aria-hidden className="mx-3 h-px min-w-4 flex-1 bg-border" />}
          </li>
        );
      })}
    </ol>
  );
}
