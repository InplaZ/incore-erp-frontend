import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/utils";
import { dinero, esPorKg, nombreUnidades, numero, precioPorUnidad, unidadesASalir } from "../../utils/peso";

/** Mismas columnas en el encabezado y en cada fila; en espacios angostos se apilan. */
const COLUMNAS = "@xl:grid-cols-[12rem_minmax(0,1fr)_5rem_8.5rem] @xl:gap-x-3 @xl:pl-12";
/** Nombre de cada campo: solo se ve cuando no está el encabezado. */
export const ETIQUETA = "mb-1 block text-xs text-slate-500 @xl:sr-only";
export const ACCION = "rounded py-1 text-blue-700 hover:underline disabled:opacity-50";
export const QUITAR = "rounded py-1 text-red-700 hover:underline disabled:opacity-50";

/** Lista de productos de una oferta, en preparación o ya guardada. */
export function ListaProductos({ precio, children }: { precio: string; children: ReactNode }) {
  return <div className="@container -mx-1 border-b border-slate-200">
    <div aria-hidden className={cn("hidden px-3 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 @xl:grid", COLUMNAS)}>
      <span>Cantidad</span><span>{precio}</span><span>Desc. %</span><span className="text-right">Importe</span>
    </div>
    {children}
  </div>;
}

/** Peso por unidad y total de la línea; si el cliente pide por kilos, las unidades que salen. */
export function PesosLinea({ tipo, unidad, kilos, pesoUnitario }: { tipo: "bolsa" | "bobina"; unidad?: string | null; kilos: number; pesoUnitario?: string | number | null }) {
  const salen = esPorKg(unidad) ? unidadesASalir(kilos, pesoUnitario) : null;
  const datos: Array<[etiqueta: string, valor: string]> = [];
  if (Number(pesoUnitario) > 0) datos.push([tipo === "bobina" ? "Peso por rollo" : "Peso por bolsa", `${numero(pesoUnitario, 6)} kg`]);
  if (salen !== null) datos.push(["Salen", `≈ ${numero(salen, 0)} ${nombreUnidades(tipo)}`]);
  else if (!esPorKg(unidad) && kilos > 0) datos.push(["Peso total", `${numero(kilos)} kg`]);
  if (!datos.length) return null;
  return <p className="col-span-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600 @xl:order-last @xl:col-span-3">
    {datos.map(([etiqueta, valor]) => <span key={etiqueta}>{etiqueta}: <b className="font-semibold text-slate-900">{valor}</b></span>)}
  </p>;
}

/** Cuánto cuesta cada bolsa o rollo: es lo que suele preguntar el cliente. */
export function PrecioUnidad({ tipo, moneda = "Bs", linea }: { tipo: "bolsa" | "bobina"; moneda?: string; linea: Parameters<typeof precioPorUnidad>[0] }) {
  const precio = precioPorUnidad(linea);
  if (!(precio > 0)) return null;
  return <p className="text-xs text-slate-500">≈ {moneda} {precio < 1 ? numero(precio, 4) : dinero(precio)} por {tipo === "bobina" ? "rollo" : "bolsa"}{Number(linea.descuento_porcentaje) > 0 && " con descuento"}</p>;
}

export default function FilaProducto({ posicion, nombre, codigo, pendiente = "", completo = false, reciente = false, miniatura, acciones, detalles, children }: {
  posicion: number;
  nombre: string;
  codigo: string;
  /** Lo que falta para que quede listo. */
  pendiente?: string;
  completo?: boolean;
  /** Recién agregado: se lleva a la vista. */
  reciente?: boolean;
  miniatura?: ReactNode;
  acciones?: ReactNode;
  /** Siguen montados al cerrar: en la oferta nueva ahí se calcula el peso. */
  detalles: ReactNode;
  /** Cantidad, precio, descuento e importe, en ese orden. */
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const fila = useRef<HTMLElement>(null);
  useEffect(() => {
    if (reciente) fila.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reciente]);

  return <article ref={fila} aria-label={`Producto ${posicion}: ${nombre}`} className={cn("scroll-mt-24 border-t border-slate-200", reciente && "bg-blue-50/50")}>
    <div className="flex flex-wrap items-start gap-x-3 gap-y-1 bg-blue-100/70 px-3 py-2">
      <span title={pendiente || (completo ? "Completo" : undefined)} className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold", pendiente ? "bg-amber-100 text-amber-800" : completo ? "bg-emerald-100 text-emerald-700" : "bg-blue-700 text-white")}>{posicion}</span>
      <p className="flex min-w-[11rem] flex-1 flex-wrap items-baseline gap-x-2 break-words pt-0.5 text-xs text-slate-600">
        <b className="text-[15px] font-bold text-blue-900">{nombre}</b><span>{codigo}</span>
        {completo && !pendiente && <Check aria-label="Completo" className="h-4 w-4 self-center text-emerald-600" />}
        {pendiente && <span className="font-medium text-amber-700">{pendiente}</span>}
      </p>
      {miniatura}
      <div className="flex shrink-0 items-center gap-x-3 text-xs font-semibold">
        <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className={cn("inline-flex items-center gap-0.5", ACCION)}>Detalles<ChevronDown className={cn("h-3.5 w-3.5 transition", abierta && "rotate-180")} /></button>
        {acciones}
      </div>
    </div>
    <div className={cn("grid min-w-0 grid-cols-2 items-start gap-3 px-3 pb-3 pt-2.5", COLUMNAS)}>{children}</div>
    <div className={cn("space-y-3 border-t border-dashed border-slate-200 bg-slate-50/70 px-3 py-3 @xl:pl-12", !abierta && "hidden")}>{detalles}</div>
  </article>;
}
