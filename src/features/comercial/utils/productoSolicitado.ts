import type { DatosCantidadProducto, ProductoComercialCreate } from "@/features/productos/productos.types";
import type { ProductoCotizadoEnSolicitud } from "../comercial.types";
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

/** Nombre del catálogo, o uno armado con sus características si el producto todavía es nuevo. */
export function nombreLineaCotizada(linea: ProductoCotizadoEnSolicitud): string {
  if (linea.producto?.nombre) return linea.producto.nombre;
  const version = linea.especificacionProductoSolicitadoVersion;
  if (!version) return "Producto solicitado";

  const { especificacionBolsa: bolsa, especificacionBobina: bobina } = version;
  const dimension = (valor: unknown) => {
    if (valor === null || valor === undefined || valor === "") return "";
    const numero = Number(valor);
    return Number.isFinite(numero) ? String(numero) : String(valor);
  };
  const medidas = bolsa
    ? [bolsa.ancho_desdoblado, version.micraje, bolsa.largo_desdoblado]
    : [bobina?.ancho_desdoblado ?? bobina?.ancho_doblado, version.micraje, bobina?.longitud];
  return [bolsa ? "BLS" : "BOB", version.material, version.color_bolsa, medidas.map(dimension).filter(Boolean).join("X")]
    .filter(Boolean)
    .join(" ")
    .toUpperCase();
}
