import { useState, type ReactNode } from "react";
import { cn } from "@/utils";
import { dinero, numero } from "../../utils/peso";
import type { CostoPorKg, CostosLinea, DesglosePrecio } from "../../utils/precioCotizador";

/** Sin flechas y con el mismo borde derecho que VALOR, para que los números queden en línea. */
const CAMPO = "h-7 w-20 rounded-md border border-slate-200 bg-white pl-2 pr-[7px] text-right text-xs @[42rem]:text-[13px] tabular-nums text-slate-900 [appearance:textfield] disabled:bg-slate-100 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
const VALOR = "pr-2 tabular-nums text-slate-900";
const CUADRO = "flex min-h-52 flex-col rounded-lg border border-slate-200 bg-white p-3";
const TITULO = "mb-1 text-xs @[42rem]:text-[13px] font-semibold text-slate-900";
const FILA = "flex min-h-8 items-center justify-between gap-3";
/** Se muestra con dos decimales; el cálculo los usa todos. */
const monto = (valor?: number | null) => valor == null ? "—" : dinero(valor);
/** «6.1500» → «6.15». */
const sinCeros = (valor: string) => valor && String(Number(valor));

function Paso({ etiqueta, valor, total = false, mas = false }: { etiqueta: ReactNode; valor?: number | null; total?: boolean; /** Es algo que se suma. */ mas?: boolean }) {
  return <div className={cn(FILA, total && "mt-auto border-t border-slate-300 font-semibold text-slate-900")}>
    <span>{etiqueta}</span><span className={VALOR}>{mas && valor != null && "+ "}{monto(valor)}</span>
  </div>;
}

/** Un costo por kg que parte del valor del Cotizador y se puede cambiar solo para este producto. */
function CampoCosto({ etiqueta, valor, normal, bloqueada, onCambio }: { etiqueta: string; valor?: string; normal: string; bloqueada?: boolean; onCambio: (valor: string) => void }) {
  // Mientras se escribe puede quedar vacío; al salir vacío vuelve el valor del Cotizador.
  const [escrito, setEscrito] = useState<string | null>(null);
  const cambiado = Boolean(valor) && Number(valor) !== Number(normal);
  return <div>
    <label className={FILA}>{etiqueta}
      <input type="number" min="0" step="0.01" disabled={bloqueada} value={escrito ?? sinCeros(valor || normal)}
        onChange={(event) => { setEscrito(event.target.value); onCambio(Number(event.target.value) < 0 ? "0" : event.target.value); }}
        onBlur={() => setEscrito(null)} className={cn(CAMPO, cambiado && "border-blue-400 bg-blue-50")} />
    </label>
    {cambiado && !bloqueada && <p className="pb-1 text-right">Normal: {monto(Number(normal))} · <button type="button" onClick={() => { setEscrito(null); onCambio(""); }} className="font-semibold text-blue-700 hover:underline">Restablecer</button></p>}
  </div>;
}

/** Cuánto cuesta un kilo y, al lado, a cuánto se vende. Lo que se puede cambiar está en la misma línea en que se suma. */
export default function CostosCotizador({ valor, margenes, faltaMargen, sinMargen = "Elegir margen", manoObra, costosIndirectos, costo, desglose, impresion, descuento, bloqueada, soloLectura = false, onCambio = () => {} }: {
  valor: CostosLinea;
  margenes: Array<{ id: number; nombre: string; porcentaje: string | number; activo: boolean }>;
  /** Sin margen no hay precio: se resalta. */
  faltaMargen: boolean;
  /** Texto cuando no se eligió ninguno. */
  sinMargen?: string;
  /** Valores de los parámetros del Cotizador, mientras no se ajusten aquí. */
  manoObra: string;
  costosIndirectos: string;
  /** Sin él mientras no se conozcan el material y la tarifa de impresión. */
  costo?: CostoPorKg;
  /** Sin él mientras no haya un precio calculado. */
  desglose?: DesglosePrecio;
  /** "1 cara, 2 colores": va junto a su costo. */
  impresion?: string;
  /** Descuento de la línea, en %. */
  descuento?: string;
  bloqueada?: boolean;
  /** Lo que se registró, como texto: la oferta ya se envió. */
  soloLectura?: boolean;
  onCambio?: (cambios: CostosLinea) => void;
}) {
  const margen = margenes.find((item) => String(item.id) === valor.cotizador_margen_id);
  const rebaja = desglose ? desglose.precio * Number(descuento || 0) / 100 : 0;
  const etiquetaImpresion = impresion ? `Impresión: ${impresion.charAt(0).toLowerCase()}${impresion.slice(1)}` : "Impresión";
  return <div className="@container"><div className="grid max-w-80 gap-3 text-xs text-slate-600 @lg:max-w-none @lg:grid-cols-[15rem_minmax(0,20rem)] @[42rem]:grid-cols-[17rem_minmax(0,23rem)] @[42rem]:text-[13px]">
    <div className={CUADRO}>
      <p className={TITULO}>Costo (Bs/kg)</p>
      <Paso etiqueta="Material" valor={costo?.material} />
      <Paso etiqueta={etiquetaImpresion} valor={costo?.impresion} />
      {soloLectura ? <>
        <Paso etiqueta="Mano de obra" valor={Number(valor.cotizador_mano_obra_kg || manoObra)} />
        <Paso etiqueta="Costos indirectos" valor={Number(valor.cotizador_costos_indirectos_kg || costosIndirectos)} />
      </> : <>
      <CampoCosto etiqueta="Mano de obra" valor={valor.cotizador_mano_obra_kg} normal={manoObra} bloqueada={bloqueada} onCambio={(cotizador_mano_obra_kg) => onCambio({ cotizador_mano_obra_kg })} />
      <CampoCosto etiqueta="Costos indirectos" valor={valor.cotizador_costos_indirectos_kg} normal={costosIndirectos} bloqueada={bloqueada} onCambio={(cotizador_costos_indirectos_kg) => onCambio({ cotizador_costos_indirectos_kg })} />
      </>}
      <Paso etiqueta={<span title="Lo que cuesta producir un kilo, antes del margen">Costo base</span>} valor={costo?.costoBase} total />
    </div>
    <div className={CUADRO}>
      <p className={TITULO}>Precio (Bs/kg)</p>
      {soloLectura ? <Paso etiqueta={margen ? `Margen: ${margen.nombre} · ${Number(margen.porcentaje)}%` : "Margen"} valor={desglose?.margen.monto} mas /> : <div className={FILA}>
        <label className="flex min-w-0 flex-1 items-center gap-2">Margen
          <select disabled={bloqueada} value={valor.cotizador_margen_id ?? ""} onChange={(event) => onCambio({ cotizador_margen_id: event.target.value })} className={cn("min-w-0 max-w-60 flex-1 rounded-lg border px-2 py-1 text-xs text-slate-900 @[42rem]:text-[13px] disabled:bg-slate-100", faltaMargen && !bloqueada ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white")}>
            <option value="">{sinMargen}</option>
            {margenes.filter((margen) => margen.activo).map((margen) => <option key={margen.id} value={String(margen.id)}>{margen.nombre} · {Number(margen.porcentaje)}%</option>)}
          </select>
        </label>
        <span className={VALOR}>{desglose && "+ "}{monto(desglose?.margen.monto)}</span>
      </div>}
      {/* Sobre este precio se calcula la factura; sin ella sería igual al precio por kg. */}
      {desglose?.factura != null && <Paso etiqueta="Precio sin factura" valor={desglose.precio - desglose.factura} />}
      {soloLectura ? <Paso etiqueta={valor.cotizador_factura ? `Factura${desglose ? ` (${numero(desglose.porcentajeFactura, 2)} %)` : ""}` : "Sin factura"} valor={desglose?.factura} mas={desglose?.factura != null} /> : <div className={FILA}>
        <label className="flex items-center gap-2">
          <input type="checkbox" disabled={bloqueada} checked={valor.cotizador_factura ?? false} onChange={(event) => onCambio({ cotizador_factura: event.target.checked })} className="h-4 w-4 rounded border-slate-300" />
          Incluir factura{desglose && ` (${numero(desglose.porcentajeFactura, 2)} %)`}
        </label>
        <span className={VALOR}>{desglose?.factura != null && "+ "}{monto(desglose?.factura)}</span>
      </div>}
      {/* Un precio ya guardado sin margen se ve en la fila, no aquí. */}
      {(desglose || faltaMargen) && <Paso etiqueta="Precio por kg" valor={desglose?.precio} total />}
      {desglose && rebaja > 0 && <>
        <Paso etiqueta={`Descuento ${numero(descuento, 2)}%`} valor={-rebaja} />
        <Paso etiqueta="Precio con descuento" valor={desglose.precio - rebaja} total />
      </>}
    </div>
  </div></div>;
}
