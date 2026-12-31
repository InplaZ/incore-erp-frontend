import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/utils";
import { dinero, esPorKg, kilosDeLinea, nombreUnidades, numero, precioPorUnidad, unidadesASalir, type totalesDeLineas } from "../../utils/peso";

const TITULO = "px-1 py-2 font-semibold";
/** Celda de la tabla: arriba el dato principal y debajo el secundario, a la misma altura en todas las columnas. */
export const CELDA = "px-1 py-2 align-top";
export const PRINCIPAL = "flex min-h-8 items-center text-[13px] text-slate-900";
export const SECUNDARIO = "mt-0.5 text-xs leading-4 text-slate-600";
export const ACCION = "text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50";

/** Tabla de productos de una oferta, en preparación o ya guardada. */
export function ListaProductos({ moneda = "Bs", totales, children }: { moneda?: string; totales: ReturnType<typeof totalesDeLineas>; children: ReactNode }) {
  return <div className="overflow-x-auto rounded-lg border border-slate-200">
    <table className="w-full min-w-[690px] table-fixed border-collapse text-sm tabular-nums">
      <thead className="border-b border-slate-200 bg-slate-100 text-left text-xs text-slate-700">
        <tr>
          <th scope="col" className={cn(TITULO, "pl-3")}>Producto</th>
          <th scope="col" className={cn(TITULO, "w-[21%]")}>Cantidad y unidad</th>
          <th scope="col" className={cn(TITULO, "w-[14%] text-right")}>Peso</th>
          <th scope="col" className={cn(TITULO, "w-[11%] text-right")}>{moneda}/kg</th>
          <th scope="col" className={cn(TITULO, "w-[14%] text-right")}>Importe {moneda}</th>
          <th scope="col" className="w-[10%]"><span className="sr-only">Acciones</span></th>
        </tr>
      </thead>
      {children}
      <tfoot className="border-t border-slate-300 bg-slate-50 whitespace-nowrap text-right text-[13px] font-semibold text-slate-900">
        <tr>
          <th scope="row" className="px-1 py-2.5 pl-3 text-left font-semibold">Total</th>
          <td className="px-1 text-left">{totales.unidades}</td>
          <td className="px-1">{totales.kilos ? `${numero(totales.kilos)} kg` : "—"}</td>
          <td />
          <td className="px-1">{dinero(totales.importe)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  </div>;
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

/** Así los guardan los productos del catálogo y los nuevos. */
interface DatosImpresion {
  impresion?: unknown;
  cara_impresion?: unknown;
  colores_cara_a?: unknown;
  colores_cara_b?: unknown;
  color_impresion?: unknown;
}

const colores = (cantidad: number) => `${cantidad} ${cantidad === 1 ? "color" : "colores"}`;

/** "1 cara, 2 colores (rojo, azul)" o "2 caras: 2 y 1 colores". */
export function textoImpresion({ impresion, cara_impresion, colores_cara_a, colores_cara_b, color_impresion }: DatosImpresion) {
  if (!impresion) return "Sin impresión";
  const nombres = Array.isArray(color_impresion) ? color_impresion.filter(Boolean) : [];
  const caraA = Number(colores_cara_a) || 0, caraB = Number(colores_cara_b) || 0;
  const lista = nombres.length ? ` (${nombres.join(", ")})` : "";
  if (cara_impresion === "dos_caras") {
    return `2 caras${caraA && caraB ? `: ${caraA} y ${caraB} colores` : nombres.length ? `, ${colores(nombres.length)}` : ""}${lista}`;
  }
  const cantidad = caraA || nombres.length;
  return `1 cara${cantidad ? `, ${colores(cantidad)}` : ""}${lista}`;
}

/** Lo que no entra en la fila: imagen, impresión y cómo queda el precio. Solo se mira; se cambia con el lápiz. */
export function DetalleProducto({ tipo, moneda = "Bs", linea, producto, margen, imagen, notas }: {
  tipo: "bolsa" | "bobina";
  moneda?: string;
  linea: Parameters<typeof precioPorUnidad>[0] & Parameters<typeof kilosDeLinea>[0];
  producto?: DatosImpresion | null;
  /** "15% con factura"; la oferta guardada no lo conserva. */
  margen?: string;
  imagen?: ReactNode;
  /** Textos que escribió la ejecutiva; los vacíos no se muestran. */
  notas?: Array<[titulo: string, texto?: string | null]>;
}) {
  const unidad = precioPorUnidad(linea);
  const porcentaje = Number(linea.descuento_porcentaje || 0);
  const subtotal = kilosDeLinea(linea) * Number(linea.precio_lista || 0);
  const importe = subtotal * (1 - porcentaje / 100);
  const dato = (titulo: string, valor: string, clase = "") => <div className={cn("flex justify-between gap-4 py-0.5", clase)}><dt className="text-slate-600">{titulo}</dt><dd className="text-right tabular-nums text-slate-900">{valor}</dd></div>;
  return <div className="flex flex-wrap items-start gap-x-8 gap-y-4 text-[13px]">
    {imagen && <figure><div className="flex flex-wrap gap-2">{imagen}</div><figcaption className="mt-1 text-xs text-slate-600">Imagen del producto</figcaption></figure>}
    <dl className="min-w-64 flex-1">
      {producto && dato("Impresión", textoImpresion(producto), "mb-2")}
      <div className="text-xs font-semibold text-slate-900">Precio</div>
      {margen && dato("Margen", margen)}
      {dato(porcentaje > 0 ? "Precio por kg sin descuento" : "Precio por kg", `${moneda} ${dinero(Number(linea.precio_lista || 0))}`)}
      {porcentaje > 0 && <>
        {dato("Subtotal", `${moneda} ${dinero(subtotal)}`)}
        {dato(`Descuento (${numero(porcentaje, 2)}%)`, `− ${moneda} ${dinero(subtotal - importe)}`)}
      </>}
      {dato("Importe", `${moneda} ${dinero(importe)}`, "mt-1 border-t border-slate-200 pt-1 font-semibold")}
      {unidad > 0 && dato(`Precio por ${tipo === "bobina" ? "rollo" : "bolsa"}`, `${moneda} ${unidad < 1 ? numero(unidad, 4) : dinero(unidad)}`)}
    </dl>
    {notas?.map(([titulo, texto]) => texto && <div key={titulo} className="min-w-0 max-w-xs text-xs text-slate-600"><p className="font-semibold text-slate-900">{titulo}</p><p className="mt-0.5 whitespace-pre-wrap break-words">{texto}</p></div>)}
  </div>;
}

export default function FilaProducto({ posicion, nombre, codigo, pendiente = "", reciente = false, acciones, onActualizar, tituloActualizar = "Actualizar", detalles, nota, onQuitar, ocupada, children }: {
  posicion: number;
  nombre: string;
  codigo: string;
  /** Lo que falta para que quede listo. */
  pendiente?: string;
  /** Recién agregado: se lleva a la vista. */
  reciente?: boolean;
  /** Junto al botón que despliega la fila. */
  acciones?: ReactNode;
  /** Lápiz junto al de quitar. */
  onActualizar?: () => void;
  tituloActualizar?: string;
  /** Siguen montados al cerrar: en la oferta nueva ahí se calcula el peso. */
  detalles: ReactNode;
  /** Aviso a todo el ancho, debajo del producto. */
  nota?: ReactNode;
  onQuitar?: () => void;
  ocupada?: boolean;
  /** Celdas de cantidad, peso, precio e importe, en ese orden. */
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const fila = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    if (reciente) fila.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reciente]);

  return <tbody ref={fila} aria-label={`Producto ${posicion}: ${nombre}`} className={cn("scroll-mt-24 border-t border-slate-200", reciente && "bg-blue-50/50")}>
    <tr className="hover:bg-slate-50">
      <td className="py-2 pl-3 pr-1.5 align-top">
        <p className="flex min-h-8 items-center break-words text-[13px] font-semibold leading-4 text-slate-900">{posicion}. {nombre}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs text-slate-600">{codigo}</span>
          <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className={cn("inline-flex h-6 items-center gap-0.5 whitespace-nowrap rounded-md border px-1.5 text-xs font-semibold", abierta ? "border-blue-700 bg-blue-700 text-white" : "border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100")}>Ver detalle<ChevronDown className={cn("h-3.5 w-3.5 transition", abierta && "rotate-180")} /></button>
          {acciones}
        </div>
        {pendiente && <p className="mt-1 text-xs font-medium leading-4 text-amber-800">{pendiente}</p>}
      </td>
      {children}
      <td className="py-2 align-top">
        <div className="flex justify-center gap-1">
        {onActualizar && <button type="button" onClick={onActualizar} aria-label={`${tituloActualizar} ${nombre}`} title={tituloActualizar} className="flex h-8 w-7 items-center justify-center rounded-md text-blue-700 hover:bg-blue-50"><Pencil className="h-4 w-4" /></button>}
        {onQuitar && <button type="button" disabled={ocupada} onClick={onQuitar} aria-label={`Quitar ${nombre}`} title="Quitar" className="flex h-8 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700 focus-visible:text-red-700 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>}
        </div>
      </td>
    </tr>
    <tr className={cn(!abierta && "hidden")}>
      <td colSpan={6} className="space-y-3 border-t border-slate-200 bg-slate-50 px-3 py-3">{detalles}</td>
    </tr>
    {nota && <tr><td colSpan={6} className="p-0">{nota}</td></tr>}
  </tbody>;
}
