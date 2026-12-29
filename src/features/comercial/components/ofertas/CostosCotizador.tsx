import type { ReactNode } from "react";
import { cn } from "@/utils";
import type { CostosLinea, DesglosePrecio } from "../../utils/precioCotizador";

const CAMPO = "w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-right text-sm text-slate-800 disabled:bg-slate-100";
const TITULO = "mb-2 text-xs font-semibold text-slate-700";
const monto = (valor: number) => valor.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
/** «6.1500» → «6.15». */
const sinCeros = (valor: string) => valor && String(Number(valor));

function Paso({ etiqueta, valor, total = false }: { etiqueta: ReactNode; valor: number; total?: boolean }) {
  return <div className={cn("flex justify-between gap-4", total ? "border-t border-slate-300 pt-1 font-semibold text-slate-900" : "text-slate-600")}>
    <dt>{etiqueta}</dt><dd className="tabular-nums">{monto(valor)}</dd>
  </div>;
}

/** Costos que se pueden ajustar y, al lado, la suma con la que sale el precio por kg. */
export default function CostosCotizador({ valor, manoObra, costosIndirectos, desglose, descuento, bloqueada, onCambio }: {
  valor: CostosLinea;
  /** Valores de los parámetros del Cotizador, mientras no se ajusten aquí. */
  manoObra: string;
  costosIndirectos: string;
  /** Sin él mientras no haya un precio calculado. */
  desglose?: DesglosePrecio;
  /** Descuento de la línea, en %. */
  descuento?: string;
  bloqueada?: boolean;
  onCambio: (cambios: CostosLinea) => void;
}) {
  const rebaja = desglose ? desglose.precio * Number(descuento || 0) / 100 : 0;
  return <div className="@container"><div className="grid items-start gap-x-10 gap-y-4 @md:grid-cols-2">
    <div>
      <p className={TITULO}>Ajustar costos</p>
      <div className="space-y-2 text-xs text-slate-600">
        <label className="flex items-center justify-between gap-3">Mano de obra (Bs/kg)
          <input type="number" min="0" step="0.0001" disabled={bloqueada} value={valor.cotizador_mano_obra_kg || sinCeros(manoObra)} onChange={(event) => onCambio({ cotizador_mano_obra_kg: event.target.value })} className={CAMPO} />
        </label>
        <label className="flex items-center justify-between gap-3">Costos indirectos (Bs/kg)
          <input type="number" min="0" step="0.0001" disabled={bloqueada} value={valor.cotizador_costos_indirectos_kg || sinCeros(costosIndirectos)} onChange={(event) => onCambio({ cotizador_costos_indirectos_kg: event.target.value })} className={CAMPO} />
        </label>
        <label className="flex items-center justify-between gap-3 py-1">Incluir factura
          <input type="checkbox" disabled={bloqueada} checked={valor.cotizador_factura ?? false} onChange={(event) => onCambio({ cotizador_factura: event.target.checked })} className="h-4 w-4 rounded border-slate-300" />
        </label>
      </div>
    </div>
    {desglose && <div>
      <p className={TITULO}>Cómo sale el precio (Bs/kg)</p>
      <dl className="space-y-1 text-xs">
        <Paso etiqueta="Material" valor={desglose.material} />
        <Paso etiqueta="Impresión" valor={desglose.impresion} />
        <Paso etiqueta="Mano de obra" valor={desglose.manoObra} />
        <Paso etiqueta="Costos indirectos" valor={desglose.indirectos} />
        <Paso etiqueta={<span title="Lo que cuesta producir un kilo, antes del margen">Costo base</span>} valor={desglose.costoBase} total />
        <Paso etiqueta={`Margen ${desglose.margen.porcentaje}%`} valor={desglose.margen.monto} />
        {desglose.factura !== null && <Paso etiqueta="Factura" valor={desglose.factura} />}
        <Paso etiqueta="Precio por kg" valor={desglose.precio} total />
        {rebaja > 0 && <>
          <Paso etiqueta={`Descuento ${Number(descuento)}%`} valor={-rebaja} />
          <Paso etiqueta="Precio con descuento" valor={desglose.precio - rebaja} total />
        </>}
      </dl>
    </div>}
  </div></div>;
}
