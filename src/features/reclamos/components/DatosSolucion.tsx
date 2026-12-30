import { formatDate } from "@/features/comercial/utils/comercial.formatters";

import { CANALES } from "../reclamos.model";
import type { SolucionReclamo } from "../reclamos.types";

/** Qué se decidió, qué se hizo y qué respondió el cliente. */
export default function DatosSolucion({ solucion }: { solucion: SolucionReclamo }) {
  return (
    <div className="space-y-2 text-sm text-foreground">
      <p className="whitespace-pre-line break-words"><strong>{solucion.tipo_label}</strong> · {solucion.descripcion}</p>
      <p className="text-xs text-muted-foreground">
        Responsable: {solucion.responsable_nombre} · Para el {formatDate(solucion.fecha_compromiso)}{solucion.referencia && ` · Referencia: ${solucion.referencia}`}
      </p>
      {solucion.estado === "descartada" && <p className="whitespace-pre-line break-words">Descartada: {solucion.motivo_descarte}</p>}
      {solucion.fecha_ejecucion && <p className="whitespace-pre-line break-words"><strong>Resultado ({formatDate(solucion.fecha_ejecucion)}):</strong> {solucion.resultado}</p>}
    </div>
  );
}

export function RespuestaDelCliente({ solucion }: { solucion: SolucionReclamo }) {
  if (solucion.conformidad === "pendiente") return <p className="text-sm text-muted-foreground">Hay que preguntarle si la solución resolvió su problema y anotar lo que responda.</p>;
  return (
    <div className="space-y-1 text-sm text-foreground">
      <p><strong>{solucion.conformidad_label}</strong>{solucion.conformidad_fecha && ` · ${formatDate(solucion.conformidad_fecha)}`}{solucion.conformidad_medio && ` · ${CANALES[solucion.conformidad_medio]}`}</p>
      {solucion.conformidad_detalle && <p className="whitespace-pre-line break-words">{solucion.conformidad_detalle}</p>}
    </div>
  );
}
