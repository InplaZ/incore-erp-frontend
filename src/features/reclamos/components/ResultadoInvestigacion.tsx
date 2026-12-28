import { formatDateTime } from "@/features/comercial/utils/comercial.formatters";

import type { InvestigacionReclamo } from "../reclamos.types";

export default function ResultadoInvestigacion({ investigacion }: { investigacion: InvestigacionReclamo }) {
  return (
    <div className="space-y-2 text-sm text-foreground">
      <p><strong>{investigacion.procede ? "El reclamo procede" : "El reclamo no procede"}</strong> · Causa: {investigacion.causa_label}</p>
      <p className="whitespace-pre-line break-words">{investigacion.conclusion}</p>
      {investigacion.fecha_conclusion && <p className="text-xs text-muted-foreground">Concluida el {formatDateTime(investigacion.fecha_conclusion)}</p>}
    </div>
  );
}
