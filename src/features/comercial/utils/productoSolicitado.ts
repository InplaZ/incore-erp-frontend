import type { DatosCantidadProducto, ProductoComercialCreate } from "@/features/productos/productos.types";
import { ventaPorSegunUnidad } from "./peso";

/**
 * Línea de oferta de un producto nuevo: queda como especificación solicitada
 * y entra al catálogo recién cuando el cliente acepta. Null si no es bolsa ni bobina.
 */
export function lineaProductoSolicitado(request: ProductoComercialCreate, pedido: DatosCantidadProducto) {
  const tipo = request.especificacion_bolsa ? "bolsa" as const : request.especificacion_bobina ? "bobina" as const : null;
  if (!tipo) return null;
  return {
    tipo_producto: tipo,
    especificacion: { categoria_producto: request.producto.categoria, ...request.version },
    especificacion_bolsa: tipo === "bolsa" ? request.especificacion_bolsa : undefined,
    especificacion_bobina: tipo === "bobina" ? request.especificacion_bobina : undefined,
    cantidad: pedido.cantidad,
    unidad_comercial: pedido.unidad_comercial as string,
    venta_por: ventaPorSegunUnidad(pedido.unidad_comercial, tipo),
    peso_kg: tipo === "bobina" ? String(request.especificacion_bobina?.peso ?? "") || null : null,
  };
}

export type LineaProductoSolicitado = NonNullable<ReturnType<typeof lineaProductoSolicitado>>;
