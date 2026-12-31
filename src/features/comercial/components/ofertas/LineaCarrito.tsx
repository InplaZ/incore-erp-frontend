import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/utils"
import FilaProducto, { ACCION, CELDA, CeldasDescuento, DetalleProducto, PesosLinea, PRINCIPAL, PrecioUnidad, SECUNDARIO, UnidadesAproximadas } from "./FilaProducto";
import { useDescuento } from "../../utils/descuento";
import { enLetras } from "../../utils/enLetras";
import { dinero, kilosDeLinea, numero, opcionesPedido, ventaPorSegunUnidad } from "../../utils/peso";

export const CAMPO = "h-8 w-full min-w-0 rounded-md border text-[13px] text-slate-800 disabled:bg-slate-100 @[54rem]:text-sm";
/** Sin flechas, para que entren las cantidades grandes. */
export const NUMERO = "pl-0 pr-1 text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
/** Cuánto queda a la vista la cantidad en letras después de la última tecla. */
const MS_EN_LETRAS = 3000;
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

/** Un producto de la oferta en una fila: la cantidad se llena a la vista y el precio se define en el detalle. */
export default function LineaCarrito({ posicion, linea, margenes, importe, aviso, sinFactura = false, bloqueada, ocupada, reciente, imagen, tituloImagen, precio, nota, notas, onEditar, tituloEditar, onCambio, onQuitar, onActualizar, children }: {
  posicion: number;
  linea: DatosLineaCarrito;
  margenes: Array<{ id: number; nombre: string; porcentaje: string | number }>;
  importe: number;
  /** Por qué todavía no hay precio, cuando la cantidad y el margen ya están. */
  aviso: string;
  /** Este no lleva factura y otros de la oferta sí. */
  sinFactura?: boolean;
  bloqueada: boolean;
  ocupada: boolean;
  /** Recién agregado: se lleva a la vista y, si no tiene margen, se despliega el detalle para elegirlo. */
  reciente: boolean;
  imagen?: ReactNode;
  tituloImagen?: string;
  /** Margen, factura y costos, con la impresión. */
  precio: ReactNode;
  /** A todo el ancho, debajo del producto. */
  nota?: ReactNode;
  /** Textos que se ven en el detalle. */
  notas?: ComponentProps<typeof DetalleProducto>["notas"];
  /** Lápiz para las medidas y el material de un producto nuevo ya guardado. */
  onEditar?: () => void;
  tituloEditar?: string;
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
  // Con separador de miles, como el resto de la tabla; al entrar vuelve el número tal cual para escribirlo.
  const [escribiendo, setEscribiendo] = useState(false);
  const [verLetras, setVerLetras] = useState(false);
  const espera = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(espera.current), []);
  const escribirCantidad = (cantidad: string) => {
    onCambio({ cantidad });
    setVerLetras(true);
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => setVerLetras(false), MS_EN_LETRAS);
  };
  const letras = verLetras && enLetras(linea.cantidad);
  const margen = margenes.find((item) => String(item.id) === linea.cotizador_margen_id);
  const de = `de ${linea.nombre}`;

  return <FilaProducto
    posicion={posicion} nombre={linea.nombre} codigo={linea.codigo} pendiente={bloqueada ? "" : pendiente} reciente={reciente}
    abiertaAlInicio={reciente && faltaMargen && !bloqueada} tituloDetalles="Precio y costos"
    acciones={onActualizar && <button type="button" disabled={bloqueada || ocupada} onClick={onActualizar} className={ACCION}>Actualizar</button>}
    nota={nota} onActualizar={onEditar} tituloActualizar={tituloEditar} onQuitar={onQuitar} ocupada={bloqueada || ocupada}
    detalles={<>
      <DetalleProducto linea={linea} imagen={imagen} tituloImagen={tituloImagen} precio={precio} notas={notas} />
      {children}
    </>}
  >
      <td className={CELDA}>
        <div className="relative grid max-w-44 grid-cols-[minmax(0,1fr)_4.2rem] @[54rem]:grid-cols-[minmax(0,1fr)_4.7rem]">
          <input type={escribiendo ? "number" : "text"} inputMode="decimal" min="0.01" step="0.01" aria-label={`Cantidad ${de}`} disabled={bloqueada} value={escribiendo || !linea.cantidad ? linea.cantidad : numero(linea.cantidad)} onFocus={() => setEscribiendo(true)} onBlur={() => setEscribiendo(false)} onChange={(event) => escribirCantidad(event.target.value)} className={cn(CAMPO, NUMERO, "rounded-r-none", borde(faltaCantidad && !bloqueada))} />
          <select aria-label={`El cliente pide en, ${linea.nombre}`} disabled={bloqueada} value={linea.unidad_comercial} onChange={(event) => onCambio({ unidad_comercial: event.target.value, venta_por: ventaPorSegunUnidad(event.target.value, linea.tipo_producto) })} className={cn(CAMPO, "rounded-l-none border-l-0 pl-1.5 pr-0", borde(false))}>{opcionesPedido(linea.tipo_producto, linea.unidad_comercial).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}</select>
          {letras && <p role="status" className="pointer-events-none absolute left-0 top-full z-10 mt-1 w-max max-w-80 rounded-md border border-blue-300 bg-blue-50 px-2 py-1 text-xs leading-4 text-blue-800 shadow-sm"><b>{numero(linea.cantidad)}</b> · {letras}</p>}
        </div>
        <UnidadesAproximadas tipo={linea.tipo_producto} unidad={linea.unidad_comercial} kilos={kilos} pesoUnitario={linea.peso_unitario_kg} />
      </td>
      <PesosLinea kilos={kilos} pesoUnitario={linea.peso_unitario_kg} />
      <td className={cn(CELDA, "text-right")}>
        <p className={cn(PRINCIPAL, "justify-end", !tienePrecio && "text-slate-400")}>{tienePrecio ? dinero(Number(linea.precio_lista)) : "—"}</p>
        {margen && <p title={`${margen.nombre} · ${linea.cotizador_factura ? "con" : "sin"} factura`} className={cn(SECUNDARIO, "whitespace-nowrap")}>Margen {Number(margen.porcentaje)}%</p>}
        {sinFactura && <p className={cn(SECUNDARIO, "whitespace-nowrap font-medium text-amber-800")}>Sin factura</p>}
      </td>
      <CeldasDescuento subtotal={subtotal}
        porcentaje={<input {...casillaPorcentaje} aria-label={`Descuento % ${de}`} disabled={bloqueada} className={cn(CAMPO, NUMERO, borde(false))} />}
        monto={<input {...casillaMonto} aria-label={`Descuento en Bs ${de}`} title={subtotal > 0 ? undefined : "Primero completa la cantidad y el margen"} disabled={bloqueada || !(subtotal > 0)} className={cn(CAMPO, NUMERO, borde(false))} />}
      />
      <td className={cn(CELDA, "text-right")}>
        <p className={cn(PRINCIPAL, "justify-end font-bold", !(importe > 0) && "text-slate-400")}>{dinero(importe)}</p>
        <PrecioUnidad tipo={linea.tipo_producto} linea={linea} />
      </td>
  </FilaProducto>;
}
