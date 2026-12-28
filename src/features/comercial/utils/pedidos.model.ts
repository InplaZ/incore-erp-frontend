import type { EstadoPedido, OrdenesPedido } from "../comercial.types";

/** Qué falta para que el pedido avance; vacío si no hay nada pendiente en sus órdenes de trabajo. */
export function pendientesPedido(estado: EstadoPedido, ordenes: OrdenesPedido | undefined): string[] {
  if (!ordenes || estado === "borrador" || estado === "finalizado" || estado === "cancelado") return [];
  const contar = (n: number, uno: string, varios: string) => (n > 0 ? [`${n} ${n === 1 ? uno : varios}`] : []);
  return [
    ...contar(ordenes.productos_sin_orden, "producto sin OT completa", "productos sin OT completa"),
    ...contar(ordenes.por_aprobar, "OT por aprobar", "OT por aprobar"),
    ...contar(ordenes.rechazadas, "OT rechazada: la corrige Producción", "OT rechazadas: las corrige Producción"),
    ...contar(ordenes.por_homologar, "producto por homologar en Almacenes", "productos por homologar en Almacenes"),
  ];
}
