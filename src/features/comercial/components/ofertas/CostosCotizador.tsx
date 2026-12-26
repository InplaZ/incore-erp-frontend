import type { CostosLinea } from "../../utils/precioCotizador";

const CAMPO = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800 disabled:bg-slate-100";

/** Costos que entran al precio por kg y si lleva factura. */
export default function CostosCotizador({ valor, manoObra, costosIndirectos, bloqueada, onCambio }: {
  valor: CostosLinea;
  /** Valores de los parámetros del Cotizador, mientras no se ajusten aquí. */
  manoObra: string;
  costosIndirectos: string;
  bloqueada?: boolean;
  onCambio: (cambios: CostosLinea) => void;
}) {
  return <>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <label className="text-xs text-slate-600">Mano de obra (Bs/kg)
        <input type="number" min="0" step="0.0001" disabled={bloqueada} value={valor.cotizador_mano_obra_kg || manoObra} onChange={(event) => onCambio({ cotizador_mano_obra_kg: event.target.value })} className={CAMPO} placeholder="Bs/kg" />
      </label>
      <label className="text-xs text-slate-600">Costos indirectos (Bs/kg)
        <input type="number" min="0" step="0.0001" disabled={bloqueada} value={valor.cotizador_costos_indirectos_kg || costosIndirectos} onChange={(event) => onCambio({ cotizador_costos_indirectos_kg: event.target.value })} className={CAMPO} placeholder="Bs/kg" />
      </label>
      <label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700">
        <input type="checkbox" disabled={bloqueada} checked={valor.cotizador_factura ?? false} onChange={(event) => onCambio({ cotizador_factura: event.target.checked })} className="h-4 w-4 rounded border-slate-300" />
        Incluir factura
      </label>
    </div>
    <p className="text-[11px] text-slate-500">Los valores iniciales de mano de obra y costos indirectos se toman de los parámetros activos del Cotizador; puedes ajustarlos para esta línea.</p>
  </>;
}
