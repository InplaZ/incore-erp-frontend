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

/** Alerta por fecha de entrega; la regla la decide el servidor. */
export function plazoEntrega({ entrega }: Pick<Pedido, "entrega">): { texto: string; alerta: { nombre: string; tono: string; icono: string } | null } | null {
  if (!entrega) return null;
  const { dias, riesgo } = entrega;
  const cantidad = `${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día" : "días"}`;
  const texto = dias === 0 ? "Es hoy" : dias === 1 ? "Mañana" : dias > 0 ? `En ${cantidad}` : `Atrasado ${cantidad}`;
  return { texto, alerta: ALERTAS_ENTREGA[riesgo] ?? null };
}

const ALERTAS_ENTREGA: Partial<Record<string, { nombre: string; tono: string; icono: string }>> = {
  riesgo_atraso: { nombre: "En riesgo: faltan 3 días o menos", tono: "font-medium text-amber-700 dark:text-amber-300", icono: "text-[#e0a015]" },
  riesgo_critico: { nombre: "Riesgo crítico: vence hoy o mañana y la producción no empezó", tono: "font-medium text-red-600 dark:text-red-400", icono: "text-[#d12432]" },
  atrasado: { nombre: "Atrasado: la fecha de entrega ya pasó", tono: "font-semibold text-red-800 dark:text-red-300", icono: "text-[#9e1d2c] dark:text-[#fb7185]" },
};
