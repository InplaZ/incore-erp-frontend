import { useState, type ReactNode } from "react";
import { cn } from "@/utils"
import VentanaActividad from "../actividades/VentanaActividad";
import FilaProducto, { ACCION, CELDA, DetalleProducto, PesosLinea, PRINCIPAL } from "./FilaProducto";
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
  cotizador_mano_obra_kg?: string;
  cotizador_costos_indirectos_kg?: string;
  cotizador_factura?: boolean;
  especificacion?: Record<string, unknown>;
}

/** Un producto de la oferta en una fila: la cantidad se llena a la vista y el precio se define en la ventana del lápiz. */
export default function LineaCarrito({ posicion, linea, margenes, importe, aviso, bloqueada, ocupada, reciente, imagen, precio, onCambio, onQuitar, onActualizar, children }: {
  posicion: number;
  linea: DatosLineaCarrito;
  margenes: Array<{ id: number; nombre: string; porcentaje: string | number; activo: boolean }>;
  importe: number;
  /** Por qué todavía no hay precio, cuando la cantidad y el margen ya están. */
  aviso: string;
  bloqueada: boolean;
  ocupada: boolean;
  /** Recién agregado: se lleva a la vista y, si no tiene margen, se abre la ventana para elegirlo. */
  reciente: boolean;
  imagen?: ReactNode;
  /** Margen, factura y costos: el contenido de la ventana. */
  precio: ReactNode;
  onCambio: (cambios: Partial<DatosLineaCarrito>) => void;
  onQuitar: () => void;
  onActualizar?: () => void;
  /** Va en el detalle y sigue montado al cerrarlo, porque ahí se calcula el peso. */
  children?: ReactNode;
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
  // Los cambios se ven al momento en la fila; al cancelar vuelve lo que había al abrir.
  const actual = { precio_lista: linea.precio_lista, descuento_porcentaje: linea.descuento_porcentaje, cotizador_margen_id: linea.cotizador_margen_id, cotizador_factura: linea.cotizador_factura, cotizador_mano_obra_kg: linea.cotizador_mano_obra_kg, cotizador_costos_indirectos_kg: linea.cotizador_costos_indirectos_kg };
  const [antes, setAntes] = useState<typeof actual | null>(reciente && faltaMargen && !bloqueada ? actual : null);
  const de = `de ${linea.nombre}`;

  return <><FilaProducto
    posicion={posicion} nombre={linea.nombre} codigo={linea.codigo} pendiente={bloqueada ? "" : pendiente} reciente={reciente}
    acciones={onActualizar && <button type="button" disabled={bloqueada || ocupada} onClick={onActualizar} className={ACCION}>Actualizar</button>}
    onQuitar={onQuitar} ocupada={bloqueada || ocupada}
    onActualizar={() => setAntes(actual)} tituloActualizar={bloqueada ? "Ver el precio de" : "Editar"}
    detalles={<>
      <DetalleProducto tipo={linea.tipo_producto} linea={linea} producto={linea.especificacion} imagen={imagen}
        margen={margen && `${Number(margen.porcentaje)}% ${linea.cotizador_factura ? "con" : "sin"} factura`} />
      {children}
    </>}
  >
      <td className={CELDA}>
        <div className="grid grid-cols-[minmax(0,1fr)_4.6rem]">
          <input type="number" min="0.01" step="0.01" aria-label={`Cantidad ${de}`} disabled={bloqueada} value={linea.cantidad} onChange={(event) => onCambio({ cantidad: event.target.value })} className={cn(CAMPO, NUMERO, "rounded-r-none", borde(faltaCantidad && !bloqueada))} />
          <select aria-label={`El cliente pide en, ${linea.nombre}`} disabled={bloqueada} value={linea.unidad_comercial} onChange={(event) => onCambio({ unidad_comercial: event.target.value, venta_por: ventaPorSegunUnidad(event.target.value, linea.tipo_producto) })} className={cn(CAMPO, "rounded-l-none border-l-0 pl-1.5 pr-0", borde(false))}>{opcionesPedido(linea.tipo_producto, linea.unidad_comercial).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}</select>
        </div>
      </td>
      <PesosLinea tipo={linea.tipo_producto} unidad={linea.unidad_comercial} kilos={kilos} pesoUnitario={linea.peso_unitario_kg} />
      <td className={cn(CELDA, "text-right")}>
        <p className={cn(PRINCIPAL, "justify-end", !tienePrecio && "text-slate-400")}>{tienePrecio ? dinero(Number(linea.precio_lista) * (1 - Number(linea.descuento_porcentaje || 0) / 100)) : "—"}</p>
      </td>
      <td className={cn(CELDA, "text-right")}>
        <p className={cn(PRINCIPAL, "justify-end font-bold", !(importe > 0) && "text-slate-400")}>{dinero(importe)}</p>
      </td>
  </FilaProducto>
  {antes && <VentanaActividad
    ancha titulo={bloqueada ? "Precio del producto" : "Editar producto"} descripcion={linea.nombre}
    guardar={bloqueada ? undefined : "Aplicar"} cancelar={bloqueada ? "Cerrar" : undefined} guardando={false}
    onClose={() => { if (!bloqueada) onCambio(antes); setAntes(null); }} onSubmit={() => setAntes(null)}
  >
    {precio}
    <div className="grid grid-cols-2 items-end gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600 sm:grid-cols-4">
      <label>Descuento %<input {...casillaPorcentaje} aria-label={`Descuento % ${de}`} disabled={bloqueada} className={cn(CAMPO, "mt-1 px-2 text-right", borde(false))} /></label>
      <label>Descuento Bs<input {...casillaMonto} aria-label={`Descuento en Bs ${de}`} disabled={bloqueada || !(subtotal > 0)} className={cn(CAMPO, "mt-1 px-2 text-right", borde(false))} /></label>
      <p>Subtotal<b className="block py-1.5 text-sm text-slate-900">{subtotal > 0 ? `Bs ${dinero(subtotal)}` : "—"}</b></p>
      <p>Importe<b className="block py-1.5 text-sm text-slate-900">{importe > 0 ? `Bs ${dinero(importe)}` : "—"}</b></p>
      {!(subtotal > 0) && !bloqueada && <p className="col-span-full">Para descontar en Bs, completa antes la cantidad y el margen.</p>}
    </div>
  </VentanaActividad>}</>;
}
