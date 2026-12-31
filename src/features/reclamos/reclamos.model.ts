import type {
  AccionReclamo, CanalReclamo, CategoriaReclamo, CausaReclamo, DirigidoA, EstadoReclamo, EtapaReclamo, PasoReclamo, PrioridadReclamo, Reclamo, ReclamoLista, TipoSolucion, UnidadReclamo,
} from "./reclamos.types";

/** Textos y reglas de pantalla de los reclamos. Las opciones son las mismas del backend. */

export const DIRIGIDOS: Record<DirigidoA, { nombre: string; ayuda: string }> = {
  producto: { nombre: "Un producto", ayuda: "Material, impresión, confección o entrega" },
  persona: { nombre: "Una persona", ayuda: "Ventas, reparto u otra persona de la empresa" },
};
/** Las que se pueden elegir. La elegida se conserva aunque después se haya desactivado. */
export const elegibles = (categorias: CategoriaReclamo[], dirigido: DirigidoA | "", elegida: number | null) =>
  categorias
    .filter((item) => item.dirigido_a === dirigido)
    .map((item) => ({ ...item, opciones: item.opciones.filter((opcion) => opcion.id === elegida || (item.activa && opcion.activa)) }))
    .filter((item) => item.opciones.length > 0);
export const CANALES: Record<CanalReclamo, string> = {
  whatsapp: "WhatsApp", telefono: "Teléfono", email: "Correo", presencial: "En persona", videollamada: "Videollamada", otro: "Otro",
};
export const PRIORIDADES: Record<PrioridadReclamo, string> = { baja: "Baja", normal: "Normal", alta: "Alta", urgente: "Urgente" };
export const CAUSAS: Record<CausaReclamo, string> = {
  materia_prima: "Materia prima", maquina: "Máquina", operacion: "Operación", diseno: "Diseño o especificación", transporte: "Transporte",
  comunicacion: "Comunicación", uso_cliente: "Uso del cliente", no_determinada: "No determinada", otra: "Otra",
};
export const SOLUCIONES: Record<TipoSolucion, string> = {
  reposicion: "Reposición", reproceso: "Reproceso", devolucion: "Devolución", descuento: "Descuento o nota de crédito",
  correccion: "Corrección de entrega o documento", asesoria: "Asesoría", otra: "Otra",
};
export const UNIDADES: Record<UnidadReclamo, string> = { bolsas: "Bolsas", bobinas: "Bobinas", kg: "Kg" };

export const ETAPAS: { valor: EtapaReclamo; nombre: string }[] = [
  { valor: "registro", nombre: "Registro" }, { valor: "investigacion", nombre: "Investigación" },
  { valor: "solucion", nombre: "Solución" }, { valor: "verificacion", nombre: "Respuesta del cliente" }, { valor: "cierre", nombre: "Cierre" },
];
const ETAPA_DE: Partial<Record<EstadoReclamo, EtapaReclamo>> = {
  registrado: "registro", en_investigacion: "investigacion", en_solucion: "solucion", en_verificacion: "verificacion", cerrado: "cierre",
};
/** Posición en ETAPAS; -1 si terminó sin completar el recorrido. */
export const etapaActual = (estado: EstadoReclamo) => ETAPAS.findIndex((etapa) => etapa.valor === ETAPA_DE[estado]);

/** «En verificación» no dice qué se espera. */
export const nombreEstado = (reclamo: Pick<ReclamoLista, "estado" | "estado_label">) =>
  reclamo.estado === "en_verificacion" ? "Respuesta del cliente" : reclamo.estado_label;

/** Cada paso: en qué etapa se hace, cómo se le dice al usuario y con qué acciones se cumple. */
export const PASOS: Record<PasoReclamo, { etapa: EtapaReclamo; texto: string; acciones: AccionReclamo[] }> = {
  designar: { etapa: "investigacion", texto: "Designar a quien investiga", acciones: ["iniciar_investigacion", "reasignar_investigador"] },
  iniciar: { etapa: "investigacion", texto: "Iniciar la investigación", acciones: ["iniciar_investigacion"] },
  investigar: { etapa: "investigacion", texto: "Investigar qué pasó", acciones: ["investigar"] },
  avisar: { etapa: "investigacion", texto: "Avisar al cliente que no procede", acciones: ["no_procede"] },
  proponer: { etapa: "solucion", texto: "Proponer una solución", acciones: ["proponer_solucion"] },
  ejecutar: { etapa: "solucion", texto: "Cumplir la solución", acciones: ["ejecutar_solucion"] },
  consultar: { etapa: "verificacion", texto: "Preguntar al cliente si quedó conforme", acciones: ["registrar_respuesta"] },
  decidir: { etapa: "verificacion", texto: "Buscar otra solución o cerrar", acciones: ["reabrir", "cerrar"] },
  cerrar: { etapa: "verificacion", texto: "Cerrar el reclamo", acciones: ["cerrar"] },
};

/** De quién es el turno, dicho a quien mira la pantalla. */
export function deQuienEs({ turno, en_espera, acciones_permitidas }: Pick<Reclamo, "turno" | "en_espera" | "acciones_permitidas">, usuario: number | null) {
  if (!turno) return { texto: "", mio: false };
  if (en_espera) return { texto: `En espera · Después le toca a ${turno.persona}`, mio: false };
  const puede = PASOS[turno.paso].acciones.some((accion) => acciones_permitidas.includes(accion));
  if (puede && (turno.usuario === null || turno.usuario === usuario)) return { texto: "Te toca a ti", mio: true };
  return puede
    ? { texto: `Le toca a ${turno.persona}, pero también puedes hacerlo tú`, mio: true }
    : { texto: `Esperando a ${turno.persona}`, mio: false };
}

export const COLOR_ESTADO: Record<EstadoReclamo, string> = {
  registrado: "bg-amber-500/20", en_investigacion: "bg-sky-500/15", en_solucion: "bg-sky-500/15", en_verificacion: "bg-sky-500/15",
  cerrado: "bg-emerald-500/20", no_procede: "bg-secondary", anulado: "bg-secondary",
};

/** AAAA-MM-DD en la hora del usuario. */
export function hoy(ahora = new Date()): string {
  return new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

// --- Indicadores -------------------------------------------------------------

const dia = (fecha: Date) => `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
/** Períodos de un clic, con la primera y la última fecha de cada uno. */
export function periodos(ahora = new Date()): { nombre: string; desde: string; hasta: string }[] {
  const [año, mes] = [ahora.getFullYear(), ahora.getMonth()];
  const fin = dia(ahora);
  return [
    { nombre: "Este mes", desde: dia(new Date(año, mes, 1)), hasta: fin },
    { nombre: "Mes anterior", desde: dia(new Date(año, mes - 1, 1)), hasta: dia(new Date(año, mes, 0)) },
    { nombre: "Este año", desde: dia(new Date(año, 0, 1)), hasta: fin },
    { nombre: "Todo", desde: "", hasta: "" },
  ];
}

// --- Archivos ----------------------------------------------------------------

export const MAX_ARCHIVOS = 5;
const MAX_MB = 10;
const TIPOS: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf",
};
export const ACEPTA = Object.keys(TIPOS).map((extension) => `.${extension}`).join(",");

const tipoDe = (nombre: string) => TIPOS[nombre.split(".").at(-1)?.toLowerCase() ?? ""];
export const esImagen = (nombre: string) => Boolean(tipoDe(nombre)?.startsWith("image/"));

/** El backend lo entrega sin tipo; aquí solo se le da uno de los que se aceptan. */
export const conTipo = (archivo: Blob, nombre: string) =>
  new Blob([archivo], { type: tipoDe(nombre) ?? "application/octet-stream" });

export function problemaDeArchivo(archivo: File): string {
  if (!tipoDe(archivo.name)) return `«${archivo.name}» no se admite. Elige una foto JPG, PNG o WEBP, o un PDF.`;
  if (archivo.size > MAX_MB * 1024 * 1024) return `«${archivo.name}» supera los ${MAX_MB} MB. Elige uno más liviano.`;
  return "";
}

// --- Errores del backend -------------------------------------------------------

const primerTexto = (valor: unknown): string => {
  if (typeof valor === "string") return valor;
  if (valor && typeof valor === "object") return Object.values(valor).map(primerTexto).find(Boolean) ?? "";
  return "";
};

/** Un mensaje por campo, para mostrarlo junto a cada uno; `general` va arriba del formulario. */
export function erroresDe(error: unknown): { general: string; campos: Record<string, string> } {
  const { details, message, code } = (error ?? {}) as { details?: unknown; message?: string; code?: string };
  const campos: Record<string, string> = {};
  if (code !== "FORBIDDEN" && code !== "SERVER_ERROR" && details && typeof details === "object") {
    Object.entries(details).forEach(([campo, valor]) => {
      const texto = primerTexto(valor);
      if (texto) campos[campo] = texto;
    });
  }
  const { detail, non_field_errors, ...propios } = campos;
  const general = detail ?? non_field_errors
    ?? (Object.keys(propios).length ? "Revisa los campos marcados." : message || "No se pudo guardar. Inténtalo nuevamente.");
  return { general, campos: propios };
}
