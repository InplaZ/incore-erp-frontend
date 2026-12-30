/** Tarjetas en una franja: 4 por estado de producción y 4 por riesgo de entrega. */
import type { ReactNode } from "react";

import {
  TARJETAS_ESTADO, TARJETAS_RIESGO, fmtBs, fmtKg, resumenPorEstado, resumenPorRiesgo, type EstadoFiltro, type ResumenGrupo, type RiesgoFiltro,
} from "./pedidos-ids.model";

const LUZ = { green: "bg-emerald-500", yellow: "bg-amber-400", red: "bg-red-500", late: "bg-red-800" };

interface PedidosIdsKpisProps {
  porEstado: ReturnType<typeof resumenPorEstado>;
  porRiesgo: ReturnType<typeof resumenPorRiesgo>;
  estado: EstadoFiltro;
  riesgo: RiesgoFiltro;
  onEstado: (estado: EstadoFiltro) => void;
  onRiesgo: (riesgo: RiesgoFiltro) => void;
}

export function PedidosIdsKpis({ porEstado, porRiesgo, estado, riesgo, onEstado, onRiesgo }: PedidosIdsKpisProps) {
  return (
    <div className="grid gap-2 xl:grid-cols-2">
      <Grupo titulo="Estado de producción" columnas="sm:grid-cols-4">
        {TARJETAS_ESTADO.map(t => (
          <Tarjeta key={t.filtro} titulo={t.titulo} resumen={porEstado[t.filtro]} elegida={estado === t.filtro} onClick={() => onEstado(estado === t.filtro ? "todos" : t.filtro)} />
        ))}
      </Grupo>
      <Grupo titulo="Riesgo de entrega" columnas="sm:grid-cols-4">
        {TARJETAS_RIESGO.map(t => (
          <Tarjeta key={t.riesgo} titulo={t.titulo} ayuda={t.ayuda} luz={LUZ[t.riesgo]} resumen={porRiesgo[t.riesgo]} elegida={riesgo === t.riesgo} onClick={() => onRiesgo(riesgo === t.riesgo ? "" : t.riesgo)} />
        ))}
      </Grupo>
    </div>
  );
}

function Grupo({ titulo, columnas, children }: { titulo: string; columnas: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="rounded-lg border border-border bg-card p-1">
      <h2 className="px-2 pt-1 text-xs font-medium text-muted-foreground">{titulo}</h2>
      <div className={`grid grid-cols-2 ${columnas}`}>{children}</div>
    </section>
  );
}

function Tarjeta({ titulo, ayuda, luz, resumen: r, elegida, onClick }: {
  titulo: string; ayuda?: string; luz?: string; resumen: ResumenGrupo; elegida: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={ayuda}
      aria-pressed={elegida}
      onClick={onClick}
      className={`rounded-md px-2 py-1.5 text-left transition ${elegida ? "bg-primary/10 ring-1 ring-inset ring-primary" : "hover:bg-muted"}`}
    >
      <span className="flex items-center gap-1.5 whitespace-nowrap text-sm">
        {luz && <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${luz}`} />}{titulo}
      </span>
      <b className="block text-xl leading-7 tabular-nums">{r.pedidos}</b>
      <span className="block text-xs leading-4 tabular-nums text-muted-foreground">
        {r.ids} {r.ids === 1 ? "orden" : "órdenes"}<br />
        {r.kgParcial && r.kg === 0 ? "Falta el peso" : `${fmtKg(r.kg)} kg${r.kgParcial ? "*" : ""}`}<br />
        {fmtBs(r.importe)}{r.importeParcial && "*"}
      </span>
    </button>
  );
}
