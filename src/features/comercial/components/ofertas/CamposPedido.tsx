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

const CAMPO = "mt-1 w-full rounded-lg border px-2 py-2 text-sm text-slate-800";
const NORMAL = `${CAMPO} border-slate-200 bg-white`;

/** Cantidad, unidad, margen y descuento de un producto de la oferta. El precio por kg no se escribe: sale del Cotizador. */
export default function CamposPedido({ tipo, valor, calculado, cotizador, pesoKg, unidadGuardada, onCambio }: {
  tipo: "bolsa" | "bobina";
  valor: DatosPedido;
  calculado: PrecioCalculado;
  cotizador: Pick<ReturnType<typeof usePrecioCotizador>, "margenes" | "manoObra" | "costosIndirectos">;
  pesoKg?: string | null;
  /** Una unidad antigua (fajo, metro) se conserva como opción. */
  unidadGuardada?: string | null;
  onCambio: (cambios: Partial<DatosPedido>) => void;
}) {
  const precio = Number(precioDelPedido(valor, calculado));
  const kilos = kilosDeLinea({ ...valor, peso_kg: pesoKg });
  const importe = kilos * precio * (1 - Number(valor.descuento_porcentaje || 0) / 100);
  const guardado = !valor.cotizador_margen_id && precio > 0;
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_1.5fr_.8fr]">
      <label className="text-xs text-slate-600">Cantidad<input required type="number" min="0.01" step="0.01" value={valor.cantidad} onChange={(event) => onCambio({ cantidad: event.target.value })} className={NORMAL} /></label>
      <label className="text-xs text-slate-600">El cliente pide en<select value={valor.unidad_comercial} onChange={(event) => onCambio({ unidad_comercial: event.target.value })} className={NORMAL}>{opcionesPedido(tipo, unidadGuardada ?? valor.unidad_comercial).map(([opcion, etiqueta]) => <option key={opcion} value={opcion}>{etiqueta}</option>)}</select></label>
      <label className="text-xs text-slate-600">Margen<select value={valor.cotizador_margen_id ?? ""} onChange={(event) => onCambio({ cotizador_margen_id: event.target.value })} className={precio > 0 ? NORMAL : `${CAMPO} border-amber-400 bg-amber-50`}>
        <option value="">{Number(valor.precio_lista) > 0 ? "Mantener el precio guardado" : "Elegir margen"}</option>
        {cotizador.margenes.filter((margen) => margen.activo).map((margen) => <option key={margen.id} value={String(margen.id)}>{margen.nombre} · {Number(margen.porcentaje)}%</option>)}
      </select></label>
      <label className="text-xs text-slate-600">Descuento %<input type="number" min="0" max="100" step="0.01" value={valor.descuento_porcentaje} onChange={(event) => onCambio({ descuento_porcentaje: event.target.value })} className={NORMAL} /></label>
    </div>
    <div aria-live="polite" className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
      <p>Precio por kg<b className="block text-sm text-slate-900">{precio > 0 ? `Bs ${dinero(precio)}` : "—"}</b>{guardado && "Guardado"}</p>
      <p>Peso total<b className="block text-sm text-slate-900">{kilos > 0 ? `${numero(kilos)} kg` : "—"}</b></p>
      <p className="text-right">Importe<b className="block text-sm text-slate-900">{importe > 0 ? `Bs ${dinero(importe)}` : "—"}</b></p>
    </div>
    {!(precio > 0) && <p className="text-xs font-medium text-amber-700">{MOTIVO_PRECIO[calculado.motivo]}</p>}
    <details className="rounded-lg border border-slate-200">
      <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold text-slate-700">Costos y factura<span className="ml-2 font-normal text-slate-500">{valor.cotizador_factura ? "Con factura" : "Sin factura"}</span></summary>
      <div className="space-y-3 border-t border-slate-200 p-3">
        {!valor.cotizador_margen_id && <p className="text-xs text-slate-600">Elige un margen para que estos valores entren al precio.</p>}
        <CostosCotizador valor={valor} manoObra={cotizador.manoObra} costosIndirectos={cotizador.costosIndirectos} desglose={calculado.desglose} descuento={valor.descuento_porcentaje} onCambio={onCambio} />
      </div>
    </details>
  </div>;
}
