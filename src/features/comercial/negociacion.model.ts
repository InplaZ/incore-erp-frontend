import { diasEntre, type GrupoAgenda } from "./agenda.model";
import type { OfertaNegociacion } from "./comercial.types";

/** Seguimiento de la negociación: a quién le toca y desde cuándo. */

const hace = (desde: string, ahora: Date) => {
  const dias = diasEntre(new Date(desde), ahora);
  return dias <= 0 ? "hoy" : dias === 1 ? "ayer" : `hace ${dias} días`;
};

/** Se cierra en menos de un día: conviene comunicarse ya. */
export const urgente = (oferta: OfertaNegociacion, ahora: Date) =>
  oferta.vence !== null && new Date(oferta.vence).getTime() - ahora.getTime() < 86_400_000;

export function resumenDe(oferta: OfertaNegociacion, ahora: Date): string {
  const version = oferta.version ? `V${oferta.version.numero}` : "la oferta";
  switch (oferta.situacion) {
    case "cambio_pedido": return `El cliente pidió un cambio ${hace(oferta.desde, ahora)}`;
    case "por_enviar": return oferta.version && oferta.version.numero > 1 ? `Falta enviar ${version}` : "Falta enviar la oferta";
    case "en_revision": return `Producción está revisando ${version}`;
    case "reabierta": return `Reabierta ${hace(oferta.desde, ahora)}`;
    case "esperando": return `Enviada ${hace(oferta.desde, ahora)}`;
    case "aceptada": return "Aceptada";
    default: return "Terminada";
  }
}

/** Lo que falta de nuestro lado, dicho como una tarea. */
export function tareaDe(oferta: OfertaNegociacion): string {
  switch (oferta.situacion) {
    case "cambio_pedido": return "Preparar el cambio y enviarlo";
    case "por_enviar": return "Preparar y enviar la oferta";
    case "en_revision": return "Esperar la respuesta de Producción";
    case "reabierta": return "Preparar una nueva versión";
    default: return "Contactar al cliente";
  }
}

/** Cuándo hay que ocuparse de ella: el próximo contacto o, si llega antes, su cierre automático. */
export function fechaDeOferta(oferta: OfertaNegociacion): Date {
  if (oferta.turno === "terminada") return new Date(oferta.desde);
  const fechas = [oferta.proximo?.fecha, oferta.vence].filter((fecha): fecha is string => Boolean(fecha));
  return fechas.length ? new Date(Math.min(...fechas.map((fecha) => new Date(fecha).getTime()))) : new Date(oferta.desde);
}

/** Aceptadas y rechazadas se completaron; las cerradas sin decisión del cliente, no. */
export function grupoDeOferta(oferta: OfertaNegociacion, ahora: Date): GrupoAgenda {
  if (oferta.turno === "terminada") {
    return oferta.situacion === "aceptada" || oferta.cierre?.tipo === "rechazo" ? "completadas" : "canceladas";
  }
  const dias = diasEntre(ahora, fechaDeOferta(oferta));
  return dias < 0 ? "atrasadas" : dias === 0 ? "hoy" : "proximas";
}

export const dinero = (moneda: string | null, total: string | null) =>
  total === null ? "" : `${moneda === "BOB" ? "Bs" : moneda} ${Number(total).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
