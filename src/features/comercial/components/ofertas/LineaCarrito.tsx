import type { ReactNode } from "react";
import { cn } from "@/utils"
import FilaProducto, { ACCION, ETIQUETA, QUITAR } from "./FilaProducto";
import { dinero, esPorKg, kilosDeLinea, nombreUnidades, numero, opcionesPedido, unidadesASalir, ventaPorSegunUnidad } from "../../utils/peso";

const CAMPO = "w-full min-w-0 rounded-lg border px-2 py-2 text-sm text-slate-800 disabled:bg-slate-100";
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

/** Un producto de la oferta en una fila: lo que se llena a la vista y lo demás en «Detalles». */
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
  /** Costos y pesos. Siguen montados al cerrar porque ahí se calcula el peso. */
  children: ReactNode;
}) {
  const faltaCantidad = !(Number(linea.cantidad) > 0);
  const tienePrecio = Number(linea.precio_lista) > 0;
  const faltaMargen = !linea.cotizador_margen_id && !tienePrecio;
  const falta = [faltaCantidad && "la cantidad", faltaMargen && "el margen"].filter(Boolean).join(" y ");
  const pendiente = falta ? `Falta ${falta}` : tienePrecio ? "" : aviso;
  const kilos = kilosDeLinea(linea);
  const salen = esPorKg(linea.unidad_comercial) ? unidadesASalir(kilos, linea.peso_unitario_kg) : null;
  const equivale = faltaCantidad ? "" : salen !== null ? `≈ ${numero(salen, 0)} ${nombreUnidades(linea.tipo_producto)}` : !esPorKg(linea.unidad_comercial) && kilos > 0 ? `= ${numero(kilos)} kg` : "";
  const de = `de ${linea.nombre}`;

  return <FilaProducto
    posicion={posicion} nombre={linea.nombre} codigo={linea.codigo} pendiente={bloqueada ? "" : pendiente} completo={!bloqueada && !pendiente} reciente={reciente}
    acciones={<>
      {onActualizar && <button type="button" disabled={bloqueada || ocupada} onClick={onActualizar} className={ACCION}>Actualizar</button>}
      <button type="button" disabled={bloqueada || ocupada} onClick={onQuitar} aria-label={`Quitar ${linea.nombre}`} className={QUITAR}>Quitar</button>
    </>}
    detalles={children}
  >
      <div className="col-span-2 min-w-0 @xl:col-span-1">
        <span className={ETIQUETA} aria-hidden>Cantidad</span>
        <div className="grid grid-cols-2 gap-1">
          <input type="number" min="0.01" step="0.01" aria-label={`Cantidad ${de}`} disabled={bloqueada} value={linea.cantidad} onChange={(event) => onCambio({ cantidad: event.target.value })} className={cn(CAMPO, borde(faltaCantidad && !bloqueada))} />
          <select aria-label={`El cliente pide en, ${linea.nombre}`} disabled={bloqueada} value={linea.unidad_comercial} onChange={(event) => onCambio({ unidad_comercial: event.target.value, venta_por: ventaPorSegunUnidad(event.target.value, linea.tipo_producto) })} className={cn(CAMPO, borde(false))}>{opcionesPedido(linea.tipo_producto, linea.unidad_comercial).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}</select>
        </div>
        {equivale && <p className="mt-1 text-xs text-slate-500">{equivale}</p>}
      </div>
      <div className="min-w-0">
        <span className={ETIQUETA} aria-hidden>Margen</span>
        <select aria-label={`Margen ${de}`} disabled={bloqueada} value={linea.cotizador_margen_id ?? ""} onChange={(event) => onCambio({ cotizador_margen_id: event.target.value })} className={cn(CAMPO, borde(faltaMargen && !bloqueada))}>
          <option value="">Elegir margen</option>
          {margenes.filter((margen) => margen.activo).map((margen) => <option key={margen.id} value={String(margen.id)}>{margen.nombre} · {Number(margen.porcentaje)}%</option>)}
        </select>
      </div>
      <div className="min-w-0">
        <span className={ETIQUETA} aria-hidden>Descuento %</span>
        <input type="number" min="0" max="100" step="0.01" aria-label={`Descuento % ${de}`} disabled={bloqueada} value={linea.descuento_porcentaje} onChange={(event) => onCambio({ descuento_porcentaje: event.target.value })} className={cn(CAMPO, borde(false))} />
      </div>
      <div className="min-w-0 @xl:pt-1.5 @xl:text-right">
        <span className={ETIQUETA} aria-hidden>Importe</span>
        <p className={cn("text-sm font-bold", importe > 0 ? "text-slate-900" : "text-slate-400")}>Bs {dinero(importe)}</p>
        {tienePrecio && <p className="text-xs text-slate-500">Bs {dinero(Number(linea.precio_lista))} / kg</p>}
        {linea.cotizador_factura && <p className="text-xs text-slate-500">Con factura</p>}
      </div>
  </FilaProducto>;
}
