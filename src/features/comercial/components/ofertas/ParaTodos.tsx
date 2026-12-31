import { cn } from "@/utils";
import { useDescuento } from "../../utils/descuento";
import { dinero, numero, type totalesDeLineas } from "../../utils/peso";
import { CAMPO, NUMERO } from "./LineaCarrito";

/** Factura de toda la oferta y cómo se forma el total. Con unos productos sí y otros no, dice cuántos la llevan. */
export function ResumenOferta({ con, de, factura, porcentajeFactura, totales, bloqueada, onFactura }: {
  /** Productos con factura y productos en total. */
  con: number;
  de: number;
  /** Lo que suma la factura, antes del descuento. */
  factura: number;
  /** Se muestra solo si todos los productos la llevan. */
  porcentajeFactura?: number;
  totales: Pick<ReturnType<typeof totalesDeLineas>, "subtotal" | "importe">;
  bloqueada?: boolean;
  /** Sin él es solo lectura. */
  onFactura?: (factura: boolean) => void;
}) {
  const algunos = con > 0 && con < de;
  const descuento = totales.subtotal - totales.importe;
  const fila = (titulo: string, valor: string) => <div className="flex justify-between gap-3 whitespace-nowrap py-1"><dt className="text-slate-600">{titulo}</dt><dd className="tabular-nums text-slate-900">{valor}</dd></div>;
  return <>
    {!onFactura ? <p className="text-[15px] font-semibold text-slate-900">{algunos ? `Factura en ${con} de ${de}` : con ? "Oferta con factura" : "Oferta sin factura"}</p> : <label className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
      <input type="checkbox" disabled={bloqueada} checked={con === de} ref={(casilla) => { if (casilla) casilla.indeterminate = algunos; }} onChange={() => onFactura(con < de)} className="h-4 w-4 rounded border-slate-300 accent-sidebar" />
      {algunos ? `Factura en ${con} de ${de}` : "Oferta con factura"}
    </label>}
    {(factura > 0 || descuento > 0) && <dl className="mt-2 border-b border-slate-200 pb-2 text-[15px]">
      {fila(factura > 0 ? "Sin factura" : "Sin descuento", `Bs ${dinero(totales.subtotal - factura)}`)}
      {factura > 0 && fila(con === de && porcentajeFactura ? `Factura (${numero(porcentajeFactura, 2)} %)` : "Factura", `+ ${dinero(factura)}`)}
      {descuento > 0 && fila("Descuento", `− ${dinero(descuento)}`)}
    </dl>}
  </>;
}

/** Descuento del total, en % o en Bs. A cada producto le toca el mismo %: así el monto se reparte según su importe. */
export function DescuentoGeneral({ totales, onCambio }: { totales: ReturnType<typeof totalesDeLineas>; onCambio: (porcentaje: string) => void }) {
  const { subtotal, importe } = totales;
  const { casillaPorcentaje, casillaMonto } = useDescuento({ porcentaje: String(subtotal > 0 ? (subtotal - importe) / subtotal * 100 : 0), subtotal, onCambio });
  const falta = subtotal > 0 ? undefined : "Primero completa la cantidad y el margen";
  const clase = cn(CAMPO, NUMERO, "border-blue-300 bg-white font-semibold");
  return <>
    <input {...casillaPorcentaje} aria-label="Descuento % para todos" title={falta} disabled={Boolean(falta)} className={clase} />
    <input {...casillaMonto} aria-label="Descuento en Bs para todos" title={falta} disabled={Boolean(falta)} className={clase} />
  </>;
}
