import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { cn } from "@/utils";
import { dinero, esPorKg, nombreUnidades, numero, precioPorUnidad, unidadesASalir, type totalesDeLineas } from "../../utils/peso";

const TITULO = "px-1 py-2 font-semibold";
/** Celda de la tabla: arriba el dato principal y debajo el secundario, a la misma altura en todas las columnas. */
export const CELDA = "px-1 py-2 align-top";
const DESCUENTO = "grid grid-cols-[4fr_5fr] gap-1 text-right";
export const PRINCIPAL = "flex min-h-8 items-center text-[13px] text-slate-900";
export const SECUNDARIO = "mt-0.5 text-xs leading-4 text-slate-600";
export const ACCION = "text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50";

/** Si la tabla muestra el subtotal y el descuento. Sin descuento sobran: el subtotal es el importe. */
const VerDescuento = createContext(true);

/** Tabla de productos de una oferta, en preparación o ya guardada. */
export function ListaProductos({ moneda = "Bs", verDescuento = false, totales, children }: { moneda?: string; /** Lo pidió el usuario; si algún producto ya tiene descuento se ve siempre. */ verDescuento?: boolean; totales: ReturnType<typeof totalesDeLineas>; children: ReactNode }) {
  const ver = verDescuento || totales.conDescuento;
  return <VerDescuento value={ver}>
    <div className="overflow-x-auto rounded-lg border border-slate-200">
    <table className="w-full min-w-[690px] table-fixed border-collapse text-sm tabular-nums">
      <thead className="border-b border-slate-200 bg-slate-100 text-left text-xs text-slate-700">
        <tr>
          <th scope="col" className={cn(TITULO, "pl-3")}>Producto</th>
          <th scope="col" className={cn(TITULO, ver ? "w-[18.3%]" : "w-[21%]")}>Cantidad y unidad</th>
          <th scope="col" className={cn(TITULO, "text-right", ver ? "w-[11.1%]" : "w-[14%]")}>Peso</th>
          <th scope="col" className={cn(TITULO, "text-right", ver ? "w-[11.2%]" : "w-[14%]")}>{moneda}/kg</th>
          {ver && <>
            <th scope="col" className={cn(TITULO, "w-[8.8%] text-right")}>Subtotal</th>
            <th scope="col" className={cn(TITULO, "w-[14%]")}><div className={cn(DESCUENTO, "whitespace-nowrap text-[11px]")}><span>Desc. %</span><span>Desc. {moneda}</span></div></th>
          </>}
          <th scope="col" className={cn(TITULO, "text-right", ver ? "w-[10.2%]" : "w-[15%]")}>Importe {moneda}</th>
          <th scope="col" className="w-[4%]"><span className="sr-only">Quitar</span></th>
        </tr>
      </thead>
      {children}
      <tfoot className="border-t border-slate-300 bg-slate-50 whitespace-nowrap text-right text-[13px] font-semibold text-slate-900">
        <tr>
          <th scope="row" className="px-1 py-2.5 pl-3 text-left font-semibold">Total</th>
          <td className="px-1 text-left">{totales.unidades}</td>
          <td className="px-1">{totales.kilos ? `${numero(totales.kilos)} kg` : "—"}</td>
          <td />
          {ver && <>
            <td className="px-1">{dinero(totales.subtotal)}</td>
            <td className="px-1">{totales.subtotal > totales.importe && `−${dinero(totales.subtotal - totales.importe)}`}</td>
          </>}
          <td className="px-1">{dinero(totales.importe)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
    </div>
  </VerDescuento>;
}

/** Importe antes del descuento. */
export function CeldaSubtotal({ valor }: { valor: number }) {
  if (!useContext(VerDescuento)) return null;
  return <td className={CELDA}><p className={cn(PRINCIPAL, "justify-end", !(valor > 0) && "text-slate-400")}>{dinero(valor)}</p></td>;
}

/** El descuento en sus dos formas, % y monto, en una sola columna. */
export function CeldaDescuento({ porcentaje, monto }: { porcentaje: ReactNode; monto: ReactNode }) {
  if (!useContext(VerDescuento)) return null;
  return <td className={CELDA}><div className={cn(DESCUENTO, "min-h-8 items-center text-[13px] text-slate-900")}>{porcentaje}{monto}</div></td>;
}

/** Celda con el peso total y el de cada unidad; si el cliente pide por kilos, también las unidades que salen. */
export function PesosLinea({ tipo, unidad, kilos, pesoUnitario }: { tipo: "bolsa" | "bobina"; unidad?: string | null; kilos: number; pesoUnitario?: string | number | null }) {
  const salen = esPorKg(unidad) ? unidadesASalir(kilos, pesoUnitario) : null;
  return <td className={cn(CELDA, "text-right")}>
    <p className={cn(PRINCIPAL, "justify-end")}>{kilos > 0 ? `${numero(kilos)} kg` : "—"}</p>
    {Number(pesoUnitario) > 0 && <p className={SECUNDARIO}>{numero(pesoUnitario, 6)} c/u</p>}
    {salen !== null && <p className={SECUNDARIO}>≈ {numero(salen, 0)} {nombreUnidades(tipo)}</p>}
  </td>;
}

/** Cuánto cuesta cada bolsa o rollo, ya con el descuento: es lo que suele preguntar el cliente. */
export function PrecioUnidad({ tipo, linea }: { tipo: "bolsa" | "bobina"; linea: Parameters<typeof precioPorUnidad>[0] }) {
  const precio = precioPorUnidad(linea);
  if (!(precio > 0)) return null;
  return <p title={`Precio por ${tipo === "bobina" ? "rollo" : "bolsa"}`} className={SECUNDARIO}>≈ {precio < 1 ? numero(precio, 4) : dinero(precio)} c/u</p>;
}

export default function FilaProducto({ posicion, nombre, codigo, pendiente = "", reciente = false, miniatura, acciones, tituloDetalles = "Detalles", abrir = false, detalles, nota, onQuitar, ocupada, children }: {
  posicion: number;
  nombre: string;
  codigo: string;
  /** Lo que falta para que quede listo. */
  pendiente?: string;
  /** Recién agregado: se lleva a la vista. */
  reciente?: boolean;
  miniatura?: ReactNode;
  /** Junto al botón que despliega la fila. */
  acciones?: ReactNode;
  tituloDetalles?: string;
  /** Empieza desplegada, porque ahí falta llenar algo. */
  abrir?: boolean;
  /** Siguen montados al cerrar: en la oferta nueva ahí se calcula el peso. */
  detalles: ReactNode;
  /** Aviso a todo el ancho, debajo del producto. */
  nota?: ReactNode;
  onQuitar?: () => void;
  ocupada?: boolean;
  /** Celdas de cantidad, peso, precio, subtotal, descuento e importe, en ese orden. */
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(abrir);
  const fila = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    if (reciente) fila.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reciente]);

  const columnas = useContext(VerDescuento) ? 8 : 6;
  return <tbody ref={fila} aria-label={`Producto ${posicion}: ${nombre}`} className={cn("scroll-mt-24 border-t border-slate-200", reciente && "bg-blue-50/50")}>
    <tr className="hover:bg-slate-50">
      <td className="py-2 pl-3 pr-1.5 align-top">
        <div className="flex items-start gap-2">
          <p className="flex min-h-8 min-w-0 flex-1 items-center break-words text-[13px] font-semibold leading-4 text-slate-900">{posicion}. {nombre}</p>
          {miniatura}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs text-slate-600">{codigo}</span>
          <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className={cn("inline-flex h-6 items-center gap-0.5 whitespace-nowrap rounded-md border px-1.5 text-xs font-semibold", abierta ? "border-blue-700 bg-blue-700 text-white" : "border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100")}>{tituloDetalles}<ChevronDown className={cn("h-3.5 w-3.5 transition", abierta && "rotate-180")} /></button>
          {acciones}
        </div>
        {pendiente && <p className="mt-1 text-xs font-medium leading-4 text-amber-800">{pendiente}</p>}
      </td>
      {children}
      <td className="py-2 align-top">
        {onQuitar && <button type="button" disabled={ocupada} onClick={onQuitar} aria-label={`Quitar ${nombre}`} title="Quitar" className="mx-auto flex h-8 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700 focus-visible:text-red-700 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>}
      </td>
    </tr>
    <tr className={cn(!abierta && "hidden")}>
      <td colSpan={columnas} className="space-y-3 border-t border-slate-200 bg-slate-50 px-3 py-3">{detalles}</td>
    </tr>
    {nota && <tr><td colSpan={columnas} className="p-0">{nota}</td></tr>}
  </tbody>;
}
