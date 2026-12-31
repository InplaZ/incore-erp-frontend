import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/utils";
import { dinero, esPorKg, kilosDeLinea, nombreUnidades, numero, precioPorUnidad, redondearUnidades, unidadesASalir, type totalesDeLineas } from "../../utils/peso";

const TITULO = "px-1 py-2 font-semibold @[54rem]:px-2.5";
/** Celda de la tabla: arriba el dato principal y debajo el secundario, a la misma altura en todas las columnas. */
export const CELDA = "px-1 py-2 align-top @[54rem]:px-2.5";
/** Líneas suaves entre las columnas de datos; la de acciones no lleva. */
const DIVISORES = "[&_tr>:not(:first-child):not(:last-child)]:border-l [&_tr>:not(:first-child):not(:last-child)]:border-slate-300/60";
const DESCUENTO = "grid grid-cols-[4fr_5fr] gap-1 text-right";
export const PRINCIPAL = "flex min-h-8 items-center text-[13px] text-slate-900 @[54rem]:text-sm";
export const SECUNDARIO = "mt-0.5 text-xs leading-4 text-slate-600 @[54rem]:text-[13px]";
export const ACCION = "text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50";

/** Si la tabla muestra las columnas de subtotal y descuento. */
const VerDescuento = createContext(false);

/** Tabla de productos de una oferta, en preparación o ya guardada. */
export function ListaProductos({ moneda = "Bs", verDescuento = false, cifras = 0, descuentoGeneral, totales, children }: { moneda?: string; /** Sin él, el descuento se ve en el detalle. */ verDescuento?: boolean; /** Las de la cantidad más larga: con ellas crece su columna. */ cifras?: number; /** Casillas del descuento para todos, en la fila del total. */ descuentoGeneral?: ReactNode; totales: ReturnType<typeof totalesDeLineas>; children: ReactNode }) {
  const anchoCantidad = verDescuento ? 17 + Math.min(Math.max(cifras - 5, 0), 5) : 21.5 + Math.min(Math.max(cifras - 6, 0), 5) * 1.2;
  return <VerDescuento value={verDescuento}>{/* La letra crece cuando la tabla tiene espacio. */}<div className="@container overflow-x-auto rounded-lg border border-slate-200">
    <table className={cn("w-full min-w-[690px] table-fixed border-collapse text-sm tabular-nums", DIVISORES)}>
      <thead className="border-b border-slate-200 bg-slate-100 text-left text-xs text-slate-700 @[54rem]:text-[13px]">
        <tr>
          <th scope="col" className={cn(TITULO, "pl-3 @[54rem]:pl-3")}>Producto</th>
          <th scope="col" className={TITULO} style={{ width: `${anchoCantidad}%` }}>Cantidad y unidad</th>
          <th scope="col" className={cn(TITULO, "text-right", verDescuento ? "w-[11.5%]" : "w-[13%]")}>Peso</th>
          <th scope="col" className={cn(TITULO, "text-right", verDescuento ? "w-[12%]" : "w-[13%]")}>{moneda}/kg</th>
          {verDescuento && <>
            <th scope="col" className={cn(TITULO, "w-[10%] text-right")}>Subtotal</th>
            <th scope="col" className={cn(TITULO, "w-[13%]")}><div className={cn(DESCUENTO, "whitespace-nowrap text-[11px] @[54rem]:text-[13px]")}><span>Desc. %</span><span>Desc. {moneda}</span></div></th>
          </>}
          <th scope="col" className={cn(TITULO, "text-right", verDescuento ? "w-[11%]" : "w-[13%]")}>Importe {moneda}</th>
          <th scope="col" className={verDescuento ? "w-[7.5%]" : "w-[9.5%]"}><span className="sr-only">Acciones</span></th>
        </tr>
      </thead>
      {children}
      <tfoot className="[&_td]:px-1 @[54rem]:[&_td]:px-2.5 border-t border-slate-300 bg-slate-50 whitespace-nowrap text-right text-[13px] font-semibold text-slate-900 @[54rem]:text-sm">
        <tr>
          <th scope="row" className="px-1 py-2.5 pl-3 text-left font-semibold">Total{verDescuento && descuentoGeneral && <span className="block whitespace-normal text-xs font-normal leading-4 text-slate-600">Este descuento va a todos</span>}</th>
          <td className="py-2.5 text-left">
            {/* En una línea si entran; al bajar de línea, la barra que los separa queda recortada a la izquierda. */}
            <div className="overflow-hidden"><div className="-ml-[9px] flex flex-wrap gap-x-2">{totales.unidades.map((texto) => <p key={texto} className="border-l border-slate-400 pl-2 leading-5">{texto}</p>)}</div></div>
          </td>
          <td>{totales.kilos ? `${numero(totales.kilos)} kg` : "—"}</td>
          <td />
          {verDescuento && <>
            <td>{dinero(totales.subtotal)}</td>
            <td>{descuentoGeneral ? <div className={DESCUENTO}>{descuentoGeneral}</div> : totales.subtotal > totales.importe && `−${dinero(totales.subtotal - totales.importe)}`}</td>
          </>}
          <td>{dinero(totales.importe)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  </div></VerDescuento>;
}

/** Subtotal y descuento, en % y en monto; solo salen si la tabla muestra esas columnas. */
export function CeldasDescuento({ subtotal, porcentaje, monto }: { subtotal: number; porcentaje: ReactNode; monto: ReactNode }) {
  if (!useContext(VerDescuento)) return null;
  return <>
    <td className={CELDA}><p className={cn(PRINCIPAL, "justify-end", !(subtotal > 0) && "text-slate-400")}>{dinero(subtotal)}</p></td>
    <td className={CELDA}><div className={cn(DESCUENTO, "min-h-8 items-center")}>{porcentaje}{monto}</div></td>
  </>;
}

/** Si el cliente pide por kilos, cuántas unidades son más o menos: va debajo de la cantidad y al señalarlo dice de qué número salió. */
export function UnidadesAproximadas({ tipo, unidad, kilos, pesoUnitario }: { tipo: "bolsa" | "bobina"; unidad?: string | null; kilos: number; pesoUnitario?: string | number | null }) {
  const salen = esPorKg(unidad) ? unidadesASalir(kilos, pesoUnitario) : null;
  if (!salen) return null;
  const redondeadas = redondearUnidades(salen);
  const texto = `≈ ${numero(redondeadas, 0)} ${nombreUnidades(tipo)}`;
  if (redondeadas === salen) return <p className={SECUNDARIO}>{texto}</p>;
  return <p className={cn(SECUNDARIO, "whitespace-nowrap")}>
    <span tabIndex={0} className="group relative inline-block cursor-help underline decoration-dotted underline-offset-2">{texto}
      <span role="tooltip" className="pointer-events-none invisible absolute left-0 top-full z-10 mt-1 rounded-md border border-blue-300 bg-blue-50 px-2 py-1 text-xs leading-4 text-blue-800 shadow-sm group-hover:visible group-focus:visible">Redondeo de {numero(salen, 0)} {nombreUnidades(tipo)}</span>
    </span>
  </p>;
}

/** Celda con el peso total y el de cada unidad. */
export function PesosLinea({ kilos, pesoUnitario }: { kilos: number; pesoUnitario?: string | number | null }) {
  return <td className={cn(CELDA, "text-right")}>
    <p className={cn(PRINCIPAL, "justify-end")}>{kilos > 0 ? `${numero(kilos)} kg` : "—"}</p>
    {Number(pesoUnitario) > 0 && <p className={cn(SECUNDARIO, "whitespace-nowrap")}>{numero(pesoUnitario, 6)} c/u</p>}
  </td>;
}

/** Lo que cuesta cada bolsa o rollo, ya con el descuento: va debajo del importe. */
export function PrecioUnidad({ tipo, moneda = "Bs", linea }: { tipo: "bolsa" | "bobina"; moneda?: string; linea: Parameters<typeof precioPorUnidad>[0] }) {
  const unidad = precioPorUnidad(linea);
  return unidad > 0 && <p title={`Precio por ${tipo === "bobina" ? "rollo" : "bolsa"}, en ${moneda}`} className={cn(SECUNDARIO, "whitespace-nowrap")}>≈ {unidad < 1 ? numero(unidad, 4) : dinero(unidad)} c/u</p>;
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

/** Lo que no entra en la fila: imagen, impresión y cómo queda el precio. */
export function DetalleProducto({ moneda = "Bs", linea, producto, imagen, tituloImagen, precio, porcentajeFactura = 0, notas }: {
  moneda?: string;
  linea: Parameters<typeof precioPorUnidad>[0] & Parameters<typeof kilosDeLinea>[0];
  producto?: DatosImpresion | null;
  imagen?: ReactNode;
  tituloImagen?: string;
  /** Campos para definir el precio, en lugar del resumen. */
  precio?: ReactNode;
  /** Lo que sumó la factura, en %, si el precio la lleva. */
  porcentajeFactura?: number;
  /** Textos que escribió la ejecutiva; los vacíos no se muestran. */
  notas?: Array<[titulo: string, texto?: string | null]>;
}) {
  const porcentaje = Number(linea.descuento_porcentaje || 0);
  const subtotal = kilosDeLinea(linea) * Number(linea.precio_lista || 0);
  const importe = subtotal * (1 - porcentaje / 100);
  const sinFactura = Number(linea.precio_lista || 0) / (1 + porcentajeFactura / 100);
  const dato = (titulo: string, valor: string, clase = "") => <div className={cn("flex justify-between gap-4 py-0.5", clase)}><dt className="text-slate-600">{titulo}</dt><dd className="text-right tabular-nums text-slate-900">{valor}</dd></div>;
  return <div className={cn("flex flex-wrap items-start gap-y-4 text-[13px]", precio ? "gap-x-3" : "gap-x-8")}>
    {imagen && <figure><div className="flex flex-wrap gap-2">{imagen}</div>{tituloImagen && <figcaption className="mt-1 text-xs text-slate-600">{tituloImagen}</figcaption>}</figure>}
    {precio ? <div className="min-w-64 flex-1 space-y-3">{precio}</div> : <dl className="w-80 max-w-full rounded-lg border border-slate-200 bg-white p-3">
      {producto && dato("Impresión", textoImpresion(producto), "mb-2")}
      <div className="text-xs font-semibold text-slate-900">Precio</div>
      {porcentajeFactura > 0 && <>
        {dato("Precio por kg sin factura", `${moneda} ${dinero(sinFactura)}`)}
        {dato(`Factura (${numero(porcentajeFactura, 2)} %)`, `+ ${moneda} ${dinero(Number(linea.precio_lista || 0) - sinFactura)}`)}
      </>}
      {dato(porcentaje > 0 ? "Precio por kg sin descuento" : "Precio por kg", `${moneda} ${dinero(Number(linea.precio_lista || 0))}`)}
      {porcentaje > 0 && <>
        {dato("Subtotal", `${moneda} ${dinero(subtotal)}`)}
        {dato(`Descuento (${numero(porcentaje, 2)}%)`, `− ${moneda} ${dinero(subtotal - importe)}`)}
      </>}
      {dato("Importe", `${moneda} ${dinero(importe)}`, "mt-1 border-t border-slate-200 pt-1 font-semibold")}
    </dl>}
    {notas?.map(([titulo, texto]) => texto && <div key={titulo} className="min-w-40 max-w-xs flex-1 text-xs text-slate-600"><p className="font-semibold text-slate-900">{titulo}</p><p className="mt-0.5 whitespace-pre-wrap break-words">{texto}</p></div>)}
  </div>;
}

export default function FilaProducto({ posicion, nombre, codigo, pendiente = "", reciente = false, abiertaAlInicio = false, tituloDetalles = "Ver detalle", acciones, onActualizar, tituloActualizar = "Actualizar", detalles, nota, onQuitar, ocupada, children }: {
  posicion: number;
  nombre: string;
  codigo: string;
  /** Lo que falta para que quede listo. */
  pendiente?: string;
  /** Recién agregado: se lleva a la vista. */
  reciente?: boolean;
  abiertaAlInicio?: boolean;
  /** Texto del botón que despliega la fila. */
  tituloDetalles?: string;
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
  /** Celdas de cantidad, peso, precio, descuento e importe, en ese orden. */
  children: ReactNode;
}) {
  // Una fila sí y otra no, para distinguir los productos.
  const par = posicion % 2 === 0;
  const [abierta, setAbierta] = useState(abiertaAlInicio);
  const verDescuento = useContext(VerDescuento);
  const columnas = verDescuento ? 8 : 6;
  const fila = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    if (reciente) fila.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reciente]);

  return <tbody ref={fila} aria-label={`Producto ${posicion}: ${nombre}`} className={cn("scroll-mt-24 border-t border-slate-200", par && "bg-blue-100/60")}>
    <tr className={par ? "hover:bg-blue-100" : "hover:bg-slate-50"}>
      <td className="py-2 pl-3 pr-1.5 align-top">
        <p className="flex min-h-8 items-center break-words text-[13px] font-semibold leading-4 text-slate-900 @[54rem]:text-sm @[54rem]:leading-5">{posicion}. {nombre}</p>
        {/* El botón va primero porque siempre mide igual: así los códigos quedan en línea. Con el descuento no entran juntos. */}
        <div className={cn("flex gap-x-2 gap-y-1", verDescuento ? "mt-0.5 flex-col items-start" : "items-center")}>
          <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className={cn("inline-flex h-6 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-md border px-1.5 text-xs font-semibold", abierta ? "border-sidebar bg-sidebar text-white" : "border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100")}>{tituloDetalles}<ChevronDown className={cn("h-3.5 w-3.5 transition", abierta && "rotate-180")} /></button>
          <span title={codigo} className="min-w-0 max-w-full truncate text-xs text-slate-600 @[54rem]:text-[13px]">{codigo}</span>
          {acciones}
        </div>
        {pendiente && <p className="mt-1 text-xs font-medium leading-4 text-amber-800">{pendiente}</p>}
      </td>
      {children}
      <td className="py-2 align-top">
        <div className="flex justify-center gap-1">
        {onActualizar && <button type="button" onClick={onActualizar} aria-label={`${tituloActualizar} ${nombre}`} title={tituloActualizar} className="flex h-8 w-7 items-center justify-center rounded-md text-blue-700 hover:bg-blue-50"><Pencil className="h-4 w-4" /></button>}
        {onQuitar && <button type="button" disabled={ocupada} onClick={onQuitar} aria-label={`Quitar ${nombre}`} title="Quitar" className="flex h-8 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-red-50 hover:text-red-700 focus-visible:text-red-700 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>}
        </div>
      </td>
    </tr>
    <tr className={cn(!abierta && "hidden")}>
      <td colSpan={columnas} className="space-y-3 border-t border-slate-200 bg-slate-50 px-3 py-3">{detalles}</td>
    </tr>
    {nota && <tr><td colSpan={columnas} className="p-0">{nota}</td></tr>}
  </tbody>;
}
