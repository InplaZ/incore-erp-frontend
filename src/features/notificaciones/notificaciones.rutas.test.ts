import { expect, it } from "vitest";

import { rutaNotificacion } from "./notificaciones.rutas";

it.each([
  ["orden_trabajo_revision_comercial", "pedido", "/pedido?pedido=9"],
  ["orden_trabajo_rechazada_comercial", "orden_produccion", "/produccion/ordenes-trabajo?orden=9"],
  ["orden_trabajo_lista_homologacion", "orden_produccion", "/produccion/liberacion?id=9"],
  ["pedido_listo_orden_trabajo", "pedido", "/produccion/ordenes-trabajo"],
  ["pedido_oficial", "pedido", "/produccion/pedidos-ids/9"],
  ["recordatorio_actividad", "actividad", "/agenda"],
  ["reclamo_asignado", "reclamo", "/reclamos/9"],
  ["revision_tecnica_pendiente", "revision_tecnica", "/produccion/revisiones-tecnicas?revision=9"],
])("%s abre su pantalla", (tipo, entidad_tipo, ruta) => {
  expect(rutaNotificacion({ tipo, entidad_tipo, entidad_id: 9 })).toBe(ruta);
  expect(rutaNotificacion({ tipo, entidad_tipo, entidad_id: null })).toBeNull();
});
