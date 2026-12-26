import type { ActividadComercial, CuentaComercial, TipoActividad } from "./comercial.types";

/** Agenda comercial: qué toca hoy, qué se atrasó y cómo se agrupa. */

export type GrupoAgenda = "atrasadas" | "hoy" | "proximas" | "completadas" | "canceladas";

export const TIPOS_ACTIVIDAD: { value: TipoActividad; label: string }[] = [
  { value: "llamada", label: "Llamada" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "correo", label: "Correo" },
  { value: "reunion", label: "Reunión" },
  { value: "visita", label: "Visita" },
  { value: "seguimiento", label: "Seguimiento" },
];

export const RESULTADOS = [
  "Interesado", "No contesta", "Solicita información", "Solicita cambios", "Acepta propuesta", "Rechaza propuesta",
];

export const inicioDelDia = (fecha: Date) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());

export const diasEntre = (desde: Date, hasta: Date) =>
  Math.round((inicioDelDia(hasta).getTime() - inicioDelDia(desde).getTime()) / 86_400_000);

export function grupoDe(actividad: ActividadComercial, ahora: Date): GrupoAgenda {
  if (actividad.estado === "cancelada") return "canceladas";
  if (actividad.estado === "completada") return "completadas";
  const dias = diasEntre(ahora, new Date(actividad.fecha_programada));
  return dias < 0 ? "atrasadas" : dias === 0 ? "hoy" : "proximas";
}

/** Es del ejecutivo del cliente; si el cliente no tiene, de quien la registró. */
export const esMia = (
  actividad: ActividadComercial, cliente: CuentaComercial | undefined, usuarioId: number | undefined,
) => (cliente?.ejecutivo_asignado ?? actividad.usuario) === usuarioId;

export const fechaDe = (actividad: ActividadComercial) =>
  new Date(
    actividad.estado === "completada" ? actividad.fecha_completada ?? actividad.fecha_programada
      : actividad.estado === "cancelada" ? actividad.updated_at
        : actividad.fecha_programada,
  );

/** Primero lo pendiente, de lo más atrasado a lo más lejano; después lo terminado, desde lo más reciente. */
export function ordenarPorFecha<T extends { fecha: Date; grupo: GrupoAgenda }>(items: T[]): T[] {
  const terminado = (item: T) => item.grupo === "completadas" || item.grupo === "canceladas";
  return [...items].sort((a, b) => Number(terminado(a)) - Number(terminado(b))
    || (terminado(a) ? -1 : 1) * (a.fecha.getTime() - b.fecha.getTime()));
}

export const horaDe = (fecha: Date) => fecha.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });

/** «Hoy», «Mañana» o la fecha corta, para las tablas. */
export const diaCorto = (dia: Date, ahora: Date) =>
  ({ "-1": "Ayer", "0": "Hoy", "1": "Mañana" })[String(diasEntre(ahora, dia))]
  ?? dia.toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric" });

export function nombreDelDia(dia: Date, ahora: Date): string {
  const dias = diasEntre(ahora, dia);
  const fecha = dia.toLocaleDateString("es-BO", {
    weekday: "long", day: "numeric", month: "long",
    ...(dia.getFullYear() !== ahora.getFullYear() && { year: "numeric" }),
  });
  const cercano = { "-1": "Ayer", "0": "Hoy", "1": "Mañana" }[String(dias)];
  return cercano ? `${cercano}, ${fecha}` : fecha.charAt(0).toUpperCase() + fecha.slice(1);
}

/** Valor para un campo de fecha y hora, en la hora del usuario. */
export function aCampo(fecha: Date): string {
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Atajos para no escribir la fecha a mano; evita sábados y domingos. */
export function fechasRapidas(ahora: Date): { nombre: string; fecha: Date }[] {
  const a = (dias: number, hora: number) => {
    const fecha = inicioDelDia(ahora);
    fecha.setDate(fecha.getDate() + dias);
    while (fecha.getDay() === 0 || fecha.getDay() === 6) fecha.setDate(fecha.getDate() + 1);
    fecha.setHours(hora);
    return fecha;
  };
  const enUnasHoras = new Date(ahora.getTime() + 3 * 3_600_000);
  enUnasHoras.setMinutes(enUnasHoras.getMinutes() < 30 ? 30 : 60, 0, 0);
  const manana = a(1, 9);
  return [
    ...(diasEntre(ahora, enUnasHoras) === 0 && enUnasHoras.getHours() < 19 ? [{ nombre: "Más tarde hoy", fecha: enUnasHoras }] : []),
    { nombre: diasEntre(ahora, manana) === 1 ? "Mañana 9:00" : "Lunes 9:00", fecha: manana },
    { nombre: "En 3 días", fecha: a(3, 9) },
    { nombre: "En 1 semana", fecha: a(7, 9) },
  ];
}

/** También si se le agregó texto: «Rechaza propuesta por el precio». */
export const esRechazo = (resultado: string) => resultado.trim().toLowerCase().startsWith("rechaza propuesta");
