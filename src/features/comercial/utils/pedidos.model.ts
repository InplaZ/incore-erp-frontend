import type { EstadoPedido, OrdenesPedido, Pedido } from "../comercial.types";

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

/** Días que faltan para la entrega, contados por fecha local. null si no hay fecha o el pedido ya terminó. */
export function plazoEntrega(
  { fecha_entrega_comprometida: fecha, estado }: Pick<Pedido, "fecha_entrega_comprometida" | "estado">,
  ahora = new Date(),
): { texto: string; atrasado: boolean } | null {
  if (!fecha || estado === "finalizado" || estado === "cancelado") return null;
  const entrega = new Date(/^\d{4}-\d{2}-\d{2}$/.test(fecha) ? `${fecha}T12:00:00` : fecha);
  if (Number.isNaN(entrega.getTime())) return null;
  const dia = (valor: Date) => Date.UTC(valor.getFullYear(), valor.getMonth(), valor.getDate());
  const dias = Math.round((dia(entrega) - dia(ahora)) / 86_400_000);
  if (dias === 0) return { texto: "Es hoy", atrasado: false };
  const cantidad = `${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día" : "días"}`;
  return dias > 0 ? { texto: `En ${cantidad}`, atrasado: false } : { texto: `Atrasado ${cantidad}`, atrasado: true };
}
