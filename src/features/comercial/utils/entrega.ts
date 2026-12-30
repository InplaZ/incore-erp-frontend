import type { CotizacionVersion } from "../comercial.types";

// Los mismos límites que valida el backend (entrega_service.py).
export const PLAZO_ENTREGA_MINIMO = 2;
export const PLAZO_ENTREGA_MAXIMO = 20;

export function plazoEntregaValido(valor: string): boolean {
  const dias = Number(valor);
  return valor.trim() !== "" && Number.isInteger(dias)
    && dias >= PLAZO_ENTREGA_MINIMO && dias <= PLAZO_ENTREGA_MAXIMO;
}

export function sumarPlazoEntrega(
  inicio: Date,
  dias: number,
  tipoDias: CotizacionVersion["tipo_dias"],
): string {
  const fecha = new Date(inicio);
  fecha.setHours(12, 0, 0, 0);
  let transcurridos = 0;
  while (transcurridos < dias) {
    fecha.setDate(fecha.getDate() + 1);
    if (tipoDias === "calendario" || ![0, 6].includes(fecha.getDay())) transcurridos += 1;
  }
  return fechaIso(fecha);
}

export function fechaIso(fecha: Date): string {
  return [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, "0"),
    String(fecha.getDate()).padStart(2, "0"),
  ].join("-");
}

/** El último día de vigencia todavía cuenta como vigente. */
export function estaVencido(vigenciaHasta: string | null, hoy = new Date()): boolean {
  return Boolean(vigenciaHasta && vigenciaHasta < fechaIso(hoy));
}

/** La oferta se cierra al tercer día del envío; el aviso se propone un día antes. */
export function fechaRecordatorioEnvio(hoy = new Date()): string {
  const fecha = new Date(hoy);
  fecha.setDate(fecha.getDate() + 2);
  return fechaIso(fecha);
}

/** «Crédito 15 días» → 15; cualquier otra forma de pago no da crédito. */
export function diasCreditoDeFormaPago(formaPago?: string | null): number {
  const coincidencia = /cr[eé]dito\s+(\d+)/i.exec(formaPago ?? "");
  return coincidencia ? Number(coincidencia[1]) : 0;
}

export function textoPlazoEntrega(version?: CotizacionVersion): string {
  if (version?.plazo_entrega_dias == null) return "—";
  return `${version.plazo_entrega_dias} días${version.tipo_dias === "habiles" ? " hábiles" : ""}`;
}
