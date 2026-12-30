import type { NotificacionApi } from "./notificaciones.api";

/** Pantalla donde se atiende el aviso; null si solo informa. */
export function rutaNotificacion({ tipo, entidad_tipo, entidad_id: id }: Pick<NotificacionApi, "tipo" | "entidad_tipo" | "entidad_id">): string | null {
  if (!id) return null;
  switch (entidad_tipo) {
    case "revision_tecnica":
      return `/produccion/revisiones-tecnicas?revision=${id}`;
    case "orden_produccion":
      if (tipo === "orden_trabajo_rechazada_comercial") return `/produccion/ordenes-trabajo?orden=${id}`;
      // Avisos anteriores: hoy la OT se aprueba en su pedido y el aviso trae el pedido.
      if (tipo === "orden_trabajo_revision_comercial") return "/pedido";
      return `/produccion/liberacion?id=${id}`;
    case "pedido":
      if (tipo === "pedido_listo_orden_trabajo") return "/produccion/ordenes-trabajo";
      if (tipo === "pedido_oficial") return `/produccion/pedidos-ids/${id}`;
      return `/pedido?pedido=${id}`;
    case "actividad":
      return "/agenda";
    case "reclamo":
      return `/reclamos/${id}`;
    default:
      return null;
  }
}
