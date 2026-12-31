import { useState } from "react";
import { useDescuento } from "../../utils/descuento";
import { dinero, kilosDeLinea, numero, opcionesPedido } from "../../utils/peso";
import { MOTIVO_PRECIO, type CostosLinea, type PrecioCalculado, type usePrecioCotizador } from "../../utils/precioCotizador";
import CostosCotizador from "./CostosCotizador";

export interface DatosPedido extends CostosLinea {
  cantidad: string;
  unidad_comercial: string;
  /** El guardado; con un margen elegido manda el calculado. */
  precio_lista: string;
  descuento_porcentaje: string;
}

/** Precio que se guarda: el calculado o, al editar sin tocar el margen, el que ya tenía. Vacío si falta algo. */
export const precioDelPedido = (pedido: DatosPedido, calculado: PrecioCalculado) =>
  pedido.cotizador_margen_id ? calculado.precio ?? "" : pedido.precio_lista;

/** Factura, margen y costos: se guardan junto con un precio recién calculado; el que ya estaba guardado conserva los suyos. */
export const costosDelPedido = (pedido: CostosLinea) => pedido.cotizador_margen_id ? {
  con_factura: Boolean(pedido.cotizador_factura),
  margen: Number(pedido.cotizador_margen_id),
  mano_obra_kg: pedido.cotizador_mano_obra_kg || null,
  costos_indirectos_kg: pedido.cotizador_costos_indirectos_kg || null,
} : {};

const CAMPO = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-800";

/** Cantidad, unidad, margen y descuento de un producto de la oferta. El precio por kg no se escribe: sale del Cotizador. */
export default function CamposPedido({ tipo, valor, calculado, cotizador, pesoKg, unidadGuardada, facturaGuardada, onCambio }: {
  tipo: "bolsa" | "bobina";
  valor: DatosPedido;
  calculado: PrecioCalculado;
  cotizador: Pick<ReturnType<typeof usePrecioCotizador>, "margenes" | "manoObra" | "costosIndirectos">;
  pesoKg?: string | null;
  /** Una unidad antigua (fajo, metro) se conserva como opción. */
  unidadGuardada?: string | null;
  /** null: la oferta es anterior y no guardó si el precio llevaba factura. */
  facturaGuardada?: boolean | null;
  onCambio: (cambios: Partial<DatosPedido>) => void;
}) {
  const precio = Number(precioDelPedido(valor, calculado));
  const kilos = kilosDeLinea({ ...valor, peso_kg: pesoKg });
  const subtotal = kilos * precio;
  const { casillaPorcentaje, casillaMonto } = useDescuento({ porcentaje: valor.descuento_porcentaje, subtotal, onCambio: (descuento_porcentaje) => onCambio({ descuento_porcentaje }) });
  const importe = subtotal * (1 - Number(valor.descuento_porcentaje || 0) / 100);
  const [conDescuento, setConDescuento] = useState(Number(valor.descuento_porcentaje) > 0);
  const guardado = !valor.cotizador_margen_id && precio > 0;
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <label className="text-xs text-slate-600">Cantidad<input required type="number" min="0.01" step="0.01" value={valor.cantidad} onChange={(event) => onCambio({ cantidad: event.target.value })} className={CAMPO} /></label>
      <label className="text-xs text-slate-600">El cliente pide en<select value={valor.unidad_comercial} onChange={(event) => onCambio({ unidad_comercial: event.target.value })} className={CAMPO}>{opcionesPedido(tipo, unidadGuardada ?? valor.unidad_comercial).map(([opcion, etiqueta]) => <option key={opcion} value={opcion}>{etiqueta}</option>)}</select></label>
      {conDescuento ? <>
        <label className="text-xs text-slate-600">Descuento %<input {...casillaPorcentaje} className={CAMPO} /></label>
        <label className="text-xs text-slate-600">Descuento Bs<input {...casillaMonto} disabled={!(subtotal > 0)} className={`${CAMPO} disabled:bg-slate-100`} /></label>
      </> : <button type="button" onClick={() => setConDescuento(true)} className="mb-1 self-end justify-self-start rounded-md border border-blue-300 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50">+ Descuento</button>}
    </div>
    <div aria-live="polite" className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:grid-cols-4">
      <p>Precio por kg<b className="block text-sm text-slate-900">{precio > 0 ? `Bs ${dinero(precio)}` : "—"}</b>{guardado && "Guardado"}</p>
      <p>Peso total<b className="block text-sm text-slate-900">{kilos > 0 ? `${numero(kilos)} kg` : "—"}</b></p>
      {conDescuento && <p>Subtotal<b className="block text-sm text-slate-900">{subtotal > 0 ? `Bs ${dinero(subtotal)}` : "—"}</b></p>}
      <p>Importe<b className="block text-sm text-slate-900">{importe > 0 ? `Bs ${dinero(importe)}` : "—"}</b></p>
    </div>
    {!(precio > 0) && <p className="text-xs font-medium text-amber-700">{MOTIVO_PRECIO[calculado.motivo]}</p>}
    <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      <CostosCotizador valor={valor} margenes={cotizador.margenes} faltaMargen={!(precio > 0)} sinMargen={Number(valor.precio_lista) > 0 ? "Mantener el precio guardado" : undefined} manoObra={cotizador.manoObra} costosIndirectos={cotizador.costosIndirectos} desglose={calculado.desglose} descuento={valor.descuento_porcentaje} onCambio={onCambio} />
      {facturaGuardada === null && <p className="text-xs font-medium text-amber-700">Esta oferta no guardó si el precio llevaba factura: confírmalo antes de elegir el margen.</p>}
      {guardado && <p className="text-xs text-slate-600">Para que la factura y los costos cambien el precio guardado, elige un margen.</p>}
    </div>
  </div>;
}
