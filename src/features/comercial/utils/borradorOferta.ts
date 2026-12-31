import { costosDelPedido, type DatosPedido } from "../components/ofertas/CamposPedido";
import { esPorKg } from "./peso";
import type { CostosLinea, PrecioCalculado } from "./precioCotizador";

/** Lo que se cambió en la tabla y todavía no se guardó. */
export type CambiosLinea = Partial<Omit<DatosPedido, "precio_lista">> & {
  /** Usar los costos de hoy, aunque no se cambie nada más. */
  recalcular?: boolean;
};

type Numero = string | number | null | undefined;

/** Un producto de una oferta en borrador, como lo devuelve el sistema. */
export interface LineaGuardada {
  cantidad: Numero;
  unidad_comercial?: string | null;
  precio_lista: Numero;
  descuento_porcentaje?: Numero;
  peso_kg?: Numero;
  peso_unitario_kg?: Numero;
  con_factura?: boolean | null;
  margen?: number | null;
  mano_obra_kg?: Numero;
  costos_indirectos_kg?: Numero;
}

const CAMPOS_PRECIO = ["cotizador_margen_id", "cotizador_mano_obra_kg", "cotizador_costos_indirectos_kg", "cotizador_factura"] as const;
const CAMPOS_PEDIDO = ["cantidad", "unidad_comercial", "descuento_porcentaje"] as const;

const igual = (a: unknown, b: unknown) => {
  const texto = (valor: unknown) => (valor === undefined || valor === null ? "" : String(valor));
  if (texto(a) === texto(b)) return true;
  return texto(a) !== "" && texto(b) !== "" && Number(a) === Number(b);
};

/** El peso de lo que se está escribiendo; al guardar, el sistema lo vuelve a calcular con las medidas. */
function pesoDelPedido(guardada: LineaGuardada, pedido: DatosPedido) {
  if (igual(pedido.cantidad, guardada.cantidad) && pedido.unidad_comercial === (guardada.unidad_comercial || "unidad")) return guardada.peso_kg == null ? null : String(guardada.peso_kg);
  if (esPorKg(pedido.unidad_comercial)) return pedido.cantidad;
  const unidad = Number(guardada.peso_unitario_kg);
  return unidad > 0 ? String(Number((unidad * Number(pedido.cantidad || 0)).toFixed(6))) : null;
}

/**
 * Un producto guardado con sus cambios. El precio guardado se respeta: solo se
 * vuelve a calcular si cambia el margen, la factura o un costo.
 */
export function lineaConCambios(guardada: LineaGuardada, cambios: CambiosLinea, calcular: (costos: CostosLinea) => PrecioCalculado) {
  const { recalcular = false, ...editado } = cambios;
  const original: DatosPedido = {
    cantidad: String(Number(guardada.cantidad) || ""),
    unidad_comercial: guardada.unidad_comercial || "unidad",
    precio_lista: String(guardada.precio_lista ?? ""),
    descuento_porcentaje: String(guardada.descuento_porcentaje ?? "0"),
    cotizador_margen_id: guardada.margen ? String(guardada.margen) : "",
    cotizador_mano_obra_kg: guardada.mano_obra_kg == null ? "" : String(guardada.mano_obra_kg),
    cotizador_costos_indirectos_kg: guardada.costos_indirectos_kg == null ? "" : String(guardada.costos_indirectos_kg),
    cotizador_factura: guardada.con_factura ?? false,
  };
  const pedido: DatosPedido = { ...original, ...editado };
  const calculado = calcular(pedido);
  const cambiaPrecio = recalcular || CAMPOS_PRECIO.some((campo) => !igual(pedido[campo], original[campo]));
  if (cambiaPrecio) pedido.precio_lista = pedido.cotizador_margen_id ? calculado.precio ?? "" : "";
  return {
    pedido,
    calculado,
    cambiada: cambiaPrecio || CAMPOS_PEDIDO.some((campo) => !igual(pedido[campo], original[campo])),
    /** El precio con los costos de hoy, si ya no es el que se guardó. */
    precioDeHoy: !cambiaPrecio && calculado.precio && Math.abs(Number(calculado.precio) - Number(original.precio_lista)) >= 0.005 ? Number(calculado.precio) : null,
    peso_kg: pesoDelPedido(guardada, pedido),
    /** Lo que se envía al guardar: el precio y sus costos, solo si cambiaron. */
    datos: {
      cantidad: pedido.cantidad,
      unidad_comercial: pedido.unidad_comercial,
      descuento_porcentaje: pedido.descuento_porcentaje || "0",
      ...(cambiaPrecio ? { precio_lista: pedido.precio_lista, ...costosDelPedido(pedido) } : {}),
    },
  };
}
