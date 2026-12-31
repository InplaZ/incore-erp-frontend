import { useState, type ReactNode } from "react";
import { cn } from "@/utils";
import { numero } from "../../utils/peso";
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

/** Un costo por kg que parte del valor del Cotizador y se puede cambiar solo para este producto. */
function CampoCosto({ etiqueta, valor, normal, bloqueada, onCambio }: { etiqueta: string; valor?: string; normal: string; bloqueada?: boolean; onCambio: (valor: string) => void }) {
  // Mientras se escribe puede quedar vacío; al salir vacío vuelve el valor del Cotizador.
  const [escrito, setEscrito] = useState<string | null>(null);
  const cambiado = Boolean(valor) && Number(valor) !== Number(normal);
  return <div>
    <label className="flex items-center justify-between gap-3">{etiqueta} (Bs/kg)
      <input type="number" min="0" step="0.01" disabled={bloqueada} value={escrito ?? sinCeros(valor || normal)}
        onChange={(event) => { setEscrito(event.target.value); onCambio(Number(event.target.value) < 0 ? "0" : event.target.value); }}
        onBlur={() => setEscrito(null)} className={cn(CAMPO, cambiado && "border-blue-400 bg-blue-50")} />
    </label>
    {cambiado && !bloqueada && <p className="mt-0.5 text-right">Normal: {monto(Number(normal))} · <button type="button" onClick={() => { setEscrito(null); onCambio(""); }} className="font-semibold text-blue-700 hover:underline">Restablecer</button></p>}
  </div>;
}

/** Lo que define el precio por kg (margen, factura y costos) y, al lado, la suma con la que sale el precio por kg. */
export default function CostosCotizador({ valor, margenes, faltaMargen, sinMargen = "Elegir margen", manoObra, costosIndirectos, desglose, descuento, bloqueada, onCambio }: {
  valor: CostosLinea;
  margenes: Array<{ id: number; nombre: string; porcentaje: string | number; activo: boolean }>;
  /** Sin margen no hay precio: se resalta. */
  faltaMargen: boolean;
  /** Texto cuando no se eligió ninguno. */
  sinMargen?: string;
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
      <p className={TITULO}>Definir el precio</p>
      <div className="space-y-2 text-xs text-slate-600">
        <label className="flex items-center justify-between gap-3">Margen
          <select disabled={bloqueada} value={valor.cotizador_margen_id ?? ""} onChange={(event) => onCambio({ cotizador_margen_id: event.target.value })} className={cn("w-60 rounded-lg border px-2 py-1.5 text-sm text-slate-800 disabled:bg-slate-100", faltaMargen && !bloqueada ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white")}>
            <option value="">{sinMargen}</option>
            {margenes.filter((margen) => margen.activo).map((margen) => <option key={margen.id} value={String(margen.id)}>{margen.nombre} · {Number(margen.porcentaje)}%</option>)}
          </select>
        </label>
        <label className="flex items-center justify-between gap-3 py-1">Incluir factura
          <input type="checkbox" disabled={bloqueada} checked={valor.cotizador_factura ?? false} onChange={(event) => onCambio({ cotizador_factura: event.target.checked })} className="h-4 w-4 rounded border-slate-300" />
        </label>
        <CampoCosto etiqueta="Mano de obra" valor={valor.cotizador_mano_obra_kg} normal={manoObra} bloqueada={bloqueada} onCambio={(cotizador_mano_obra_kg) => onCambio({ cotizador_mano_obra_kg })} />
        <CampoCosto etiqueta="Costos indirectos" valor={valor.cotizador_costos_indirectos_kg} normal={costosIndirectos} bloqueada={bloqueada} onCambio={(cotizador_costos_indirectos_kg) => onCambio({ cotizador_costos_indirectos_kg })} />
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
          <Paso etiqueta={`Descuento ${numero(descuento, 2)}%`} valor={-rebaja} />
          <Paso etiqueta="Precio con descuento" valor={desglose.precio - rebaja} total />
        </>}
      </dl>
    </div>}
  </div></div>;
}
