import type { ReactNode } from "react";
import { cn } from "@/utils"
import FilaProducto, { ACCION, CELDA, CeldaDescuento, CeldaSubtotal, PesosLinea, PRINCIPAL, PrecioUnidad, SECUNDARIO } from "./FilaProducto";
import { useDescuento } from "../../utils/descuento";
import { dinero, kilosDeLinea, opcionesPedido, ventaPorSegunUnidad } from "../../utils/peso";

const CAMPO = "h-8 w-full min-w-0 rounded-md border text-[13px] text-slate-800 disabled:bg-slate-100";
/** Sin flechas, para que entren las cantidades grandes. */
const NUMERO = "pl-0 pr-1 text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
/** Resalta lo que falta llenar. */
const borde = (falta: boolean) => (falta ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white");

export interface DatosLineaCarrito {
  nombre: string;
  codigo: string;
  tipo_producto: "bolsa" | "bobina";
  cantidad: string;
  unidad_comercial: string;
  venta_por: "bolsa" | "kilo" | "bobina";
  precio_lista: string;
  descuento_porcentaje: string;
  peso_kg?: string | null;
  peso_unitario_kg?: string | null;
  cotizador_margen_id?: string;
  cotizador_factura?: boolean;
}

/** Un producto de la oferta en una fila de la tabla: lo que se llena a la vista y cómo se forma el precio en «Precio y costos». */
export default function LineaCarrito({ posicion, linea, margenes, importe, aviso, bloqueada, ocupada, reciente, onCambio, onQuitar, onActualizar, children }: {
  posicion: number;
  linea: DatosLineaCarrito;
  margenes: Array<{ id: number; nombre: string; porcentaje: string | number; activo: boolean }>;
  importe: number;
  /** Por qué todavía no hay precio, cuando la cantidad y el margen ya están. */
  aviso: string;
  bloqueada: boolean;
  ocupada: boolean;
  /** Recién agregado: se lleva a la vista. */
  reciente: boolean;
  onCambio: (cambios: Partial<DatosLineaCarrito>) => void;
  onQuitar: () => void;
  onActualizar?: () => void;
  /** Margen, factura, costos y pesos. Siguen montados al cerrar porque ahí se calcula el peso. */
  children: ReactNode;
}) {
  const faltaCantidad = !(Number(linea.cantidad) > 0);
  const tienePrecio = Number(linea.precio_lista) > 0;
  const faltaMargen = !linea.cotizador_margen_id && !tienePrecio;
  const falta = [faltaCantidad && "la cantidad", faltaMargen && "el margen"].filter(Boolean).join(" y ");
  const pendiente = falta ? `Falta ${falta}` : tienePrecio ? "" : aviso;
  const kilos = faltaCantidad ? 0 : kilosDeLinea(linea);
  const subtotal = kilos * Number(linea.precio_lista || 0);
  const { casillaPorcentaje, casillaMonto } = useDescuento({ porcentaje: linea.descuento_porcentaje, subtotal, onCambio: (descuento_porcentaje) => onCambio({ descuento_porcentaje }) });
  const margen = margenes.find((item) => String(item.id) === linea.cotizador_margen_id);
  const de = `de ${linea.nombre}`;

  return <FilaProducto
    posicion={posicion} nombre={linea.nombre} codigo={linea.codigo} pendiente={bloqueada ? "" : pendiente} reciente={reciente}
    acciones={onActualizar && <button type="button" disabled={bloqueada || ocupada} onClick={onActualizar} className={ACCION}>Actualizar</button>}
    onQuitar={onQuitar} ocupada={bloqueada || ocupada}
    tituloDetalles="Precio y costos" abrir={faltaMargen && !bloqueada}
    detalles={children}
  >
      <td className={CELDA}>
        <div className="grid grid-cols-[minmax(0,1fr)_4.6rem]">
          <input type="number" min="0.01" step="0.01" aria-label={`Cantidad ${de}`} disabled={bloqueada} value={linea.cantidad} onChange={(event) => onCambio({ cantidad: event.target.value })} className={cn(CAMPO, NUMERO, "rounded-r-none", borde(faltaCantidad && !bloqueada))} />
          <select aria-label={`El cliente pide en, ${linea.nombre}`} disabled={bloqueada} value={linea.unidad_comercial} onChange={(event) => onCambio({ unidad_comercial: event.target.value, venta_por: ventaPorSegunUnidad(event.target.value, linea.tipo_producto) })} className={cn(CAMPO, "rounded-l-none border-l-0 pl-1.5 pr-0", borde(false))}>{opcionesPedido(linea.tipo_producto, linea.unidad_comercial).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}</select>
        </div>
      </td>
      <PesosLinea tipo={linea.tipo_producto} unidad={linea.unidad_comercial} kilos={kilos} pesoUnitario={linea.peso_unitario_kg} />
      <td className={cn(CELDA, "text-right")}>
        <p className={cn(PRINCIPAL, "justify-end", !tienePrecio && "text-slate-400")}>{tienePrecio ? dinero(Number(linea.precio_lista)) : "—"}</p>
        {margen && <p title={`${margen.nombre} · ${linea.cotizador_factura ? "con" : "sin"} factura`} className={cn(SECUNDARIO, "whitespace-nowrap")}>Margen {Number(margen.porcentaje)}%{linea.cotizador_factura && <span className="block">Con factura</span>}</p>}
      </td>
      <CeldaSubtotal valor={subtotal} />
      <CeldaDescuento
        porcentaje={<input {...casillaPorcentaje} aria-label={`Descuento % ${de}`} disabled={bloqueada} className={cn(CAMPO, NUMERO, borde(false))} />}
        monto={<input {...casillaMonto} aria-label={`Descuento en Bs ${de}`} title={subtotal > 0 ? undefined : "Primero completa la cantidad y el margen"} disabled={bloqueada || !(subtotal > 0)} className={cn(CAMPO, NUMERO, borde(false))} />}
      />
      <td className={cn(CELDA, "text-right")}>
        <p className={cn(PRINCIPAL, "justify-end font-bold", !(importe > 0) && "text-slate-400")}>{dinero(importe)}</p>
        <PrecioUnidad tipo={linea.tipo_producto} linea={linea} />
      </td>
  </FilaProducto>;
}
