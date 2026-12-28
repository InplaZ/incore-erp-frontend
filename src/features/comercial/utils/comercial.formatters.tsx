import {
  CalendarClock,
  FileText,
  MessageSquareWarning,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShoppingCart,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import type {
  ActividadComercial,
  CuentaComercial,
  EventoLineaTiempo,
  Pedido,
  SolicitudComercial,
} from "../comercial.types";

/* ============================================================
   CLIENTE
============================================================ */

export function getClientName(
  client: Pick<
    CuentaComercial,
    | "tipo_persona"
    | "nombre_comercial"
    | "razon_social"
    | "nombres"
    | "apellido_paterno"
    | "apellido_materno"
  >,
): string {
  if (client.tipo_persona === "juridica") {
    return client.nombre_comercial || client.razon_social || "Sin nombre";
  }

  return (
    [
      client.nombres,
      client.apellido_paterno,
      client.apellido_materno,
    ]
      .filter(Boolean)
      .join(" ") || client.nombre_comercial || client.razon_social || "Sin nombre"
  );
}

export function getInitials(name: string): string {
  const words = name.split(" ").filter(Boolean);

  if (words.length === 0) {
    return "CL";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/* ============================================================
   CUENTA COMERCIAL
============================================================ */

export function getEstadoLabel(
  estado: CuentaComercial["estado"],
): string {
  switch (estado) {
    case "cliente":
      return "Activo";

    case "prospecto":
      return "Prospecto";

    case "inactivo":
      return "Inactivo";

    default:
      return estado;
  }
}

export function getTipoRelacionLabel(
  tipoRelacion: CuentaComercial["tipo_relacion"],
): string {
  switch (tipoRelacion) {
    case "cliente":
      return "Cliente";

    case "proveedor":
      return "Proveedor";

    case "ambos":
      return "Cliente y proveedor";

    default:
      return tipoRelacion || "-";
  }
}

/* ============================================================
   ACTIVIDADES
============================================================ */

/**
 * Devuelve el componente de icono correspondiente
 * al tipo de actividad.
 *
 * No devuelve JSX para mantener este archivo como
 * una utilidad independiente de React.
 */
export function getActividadIcon(
  tipo: ActividadComercial["tipo"],
): LucideIcon {
  switch (tipo) {
    case "llamada":
      return Phone;

    case "whatsapp":
      return MessageCircle;

    case "correo":
      return Mail;

    case "reunion":
      return Users;

    case "visita":
      return MapPin;

    case "seguimiento":
      return CalendarClock;

    default:
      return CalendarClock;
  }
}

export function getActividadTipoLabel(
  tipo: ActividadComercial["tipo"],
): string {
  switch (tipo) {
    case "llamada":
      return "Llamada";

    case "whatsapp":
      return "WhatsApp";

    case "correo":
      return "Correo";

    case "reunion":
      return "Reunión";

    case "visita":
      return "Visita";

    case "seguimiento":
      return "Seguimiento";

    default:
      return tipo;
  }
}

export function getActividadEstadoLabel(
  estado: ActividadComercial["estado"],
): string {
  switch (estado) {
    case "pendiente":
      return "Pendiente";

    case "en_proceso":
      return "En proceso";

    case "completada":
      return "Completada";

    case "cancelada":
      return "Cancelada";

    default:
      return estado;
  }
}

/* ============================================================
   SOLICITUDES
============================================================ */

export function getSolicitudEstadoLabel(
  estado: SolicitudComercial["estado"],
): string {
  switch (estado) {
    case "recibida":
      return "Recibida";

    case "en_negociacion":
      return "En negociación";

    case "esperando_respuesta":
      return "Esperando respuesta";

    case "confirmada":
      return "Confirmada";

    case "cerrada_sin_respuesta":
      return "Cerrada sin respuesta";

    case "vencida":
      return "Vencida";

    case "en_viabilidad":
      return "En viabilidad";

    case "aprobada":
      return "Aprobada";

    case "rechazada":
      return "Rechazada";

    case "convertida":
      return "Convertida";

    case "cancelada":
      return "Cancelada";

    default:
      return estado;
  }
}

/* ============================================================
   PEDIDOS
============================================================ */

export function getPedidoEstadoLabel(
  estado: Pedido["estado"],
): string {
  switch (estado) {
    case "borrador":
      return "Por confirmar";

    case "confirmado":
      return "En revisión de OT";

    case "pendiente_homologacion":
      return "Pendiente de homologación";

    case "habilitado_produccion":
      return "Oficial";

    case "en_produccion":
      return "En producción";

    case "finalizado":
      return "Finalizado";

    case "cancelado":
      return "Cancelado";

    default:
      return estado;
  }
}

/* ============================================================
   FECHAS
============================================================ */

export function formatDate(
  value?: string | null,
): string {
  if (!value) {
    return "Sin fecha";
  }

  // Una fecha sin hora se lee como UTC y en Bolivia mostraría el día anterior.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatDateTime(
  value?: string | null,
): string {
  if (!value) {
    return "Sin fecha";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ============================================================
   NÚMEROS
============================================================ */

export function formatNumber(
  value?: string | number | null,
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "";
  }

  const number = Number(value);

  if (Number.isNaN(number)) {
    return String(value);
  }

  return new Intl.NumberFormat("es-BO", {
    maximumFractionDigits: 2,
  }).format(number);
}

/** Cómo se muestra cada tipo de hecho del historial. */
export const CATEGORIAS: Record<EventoLineaTiempo["categoria"], { nombre: string; icono: LucideIcon; color: string }> = {
  actividad: { nombre: "Actividades", icono: CalendarClock, color: "bg-primary/15 text-primary" },
  oferta: { nombre: "Ofertas", icono: FileText, color: "bg-sky-500/15 text-sky-600" },
  pedido: { nombre: "Pedidos", icono: ShoppingCart, color: "bg-emerald-500/15 text-emerald-600" },
  reclamo: { nombre: "Reclamos", icono: MessageSquareWarning, color: "bg-destructive/10 text-destructive" },
  ficha: { nombre: "Datos del cliente", icono: UserRound, color: "bg-amber-500/15 text-amber-600" },
};
