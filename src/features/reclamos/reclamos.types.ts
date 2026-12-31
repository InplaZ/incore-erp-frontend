import type { TipoActividad } from "@/features/comercial/comercial.types";

export type EstadoReclamo =
  | "registrado" | "en_investigacion" | "en_solucion" | "en_verificacion" | "cerrado" | "no_procede" | "anulado";
export type MotivoReclamo =
  | "calidad" | "medidas" | "impresion" | "cantidad" | "producto_equivocado" | "entrega" | "atencion" | "documentos" | "otro";
/** Contra qué se reclama: define qué motivos se ofrecen y qué se pide. */
export type DirigidoA = "producto" | "persona";

export interface OpcionReclamo {
  id: number;
  nombre: string;
  /** false: es por el pedido entero, así que no se pide producto ni cantidad. */
  afecta_producto: boolean;
  /** false: no se pregunta de qué pedido es. */
  pide_pedido: boolean;
  activa: boolean;
}

export interface CategoriaReclamo {
  id: number;
  dirigido_a: DirigidoA;
  nombre: string;
  /** Qué área investiga los reclamos de esta categoría. */
  investiga: "produccion" | "ventas";
  activa: boolean;
  opciones: OpcionReclamo[];
}

export type NuevaCategoria = Pick<CategoriaReclamo, "dirigido_a" | "nombre" | "investiga">;

export type PrioridadReclamo = "baja" | "normal" | "alta" | "urgente";
export type CanalReclamo = "telefono" | "email" | "whatsapp" | "presencial" | "videollamada" | "otro";
export type UnidadReclamo = "bolsas" | "bobinas" | "kg";
export type EtapaReclamo = "registro" | "investigacion" | "solucion" | "verificacion" | "cierre";
/** Lo que el backend permite a este usuario en este momento. */
export type AccionReclamo =
  | "agregar_evidencia" | "retirar_evidencia" | "corregir" | "corregir_motivo" | "anular"
  | "indicar_involucrado" | "declarar_conflicto" | "retirar_involucrado"
  | "iniciar_investigacion" | "reasignar_investigador" | "investigar" | "observar_investigacion"
  | "poner_en_espera" | "reanudar" | "no_procede"
  | "proponer_solucion" | "corregir_solucion" | "cambiar_responsable" | "crear_tarea" | "ejecutar_solucion"
  | "registrar_respuesta" | "cerrar" | "reabrir" | "reabrir_en_solucion" | "agendar";
export type TipoSolucion = "reposicion" | "reproceso" | "devolucion" | "descuento" | "correccion" | "asesoria" | "otra";
export type CausaReclamo =
  | "materia_prima" | "maquina" | "operacion" | "diseno" | "transporte" | "comunicacion" | "uso_cliente" | "no_determinada" | "otra";

/** Qué falta hacer para que el reclamo avance. */
export type PasoReclamo =
  | "designar" | "iniciar" | "investigar" | "avisar" | "proponer" | "ejecutar" | "consultar" | "decidir" | "cerrar";

export interface TurnoReclamo {
  paso: PasoReclamo;
  /** null: no es una persona en particular (Gerencia, o cualquier ejecutiva si el cliente no tiene). */
  usuario: number | null;
  persona: string;
}

export interface ReclamoLista {
  id: number;
  numero: string;
  cuenta_comercial: number;
  cliente_nombre: string;
  ejecutiva_a_cargo: { id: number; nombre: string } | null;
  pedido: number | null;
  pedido_numero: string | null;
  producto_nombre: string | null;
  motivo: MotivoReclamo;
  /** «Categoría: motivo»; en los anteriores a las categorías, el motivo general. */
  motivo_label: string;
  /** null en los reclamos anteriores a las categorías. */
  opcion: number | null;
  dirigido_a: DirigidoA | null;
  /** Si corresponde indicar producto y cantidad. */
  afecta_producto: boolean;
  pide_pedido: boolean;
  prioridad: PrioridadReclamo;
  estado: EstadoReclamo;
  estado_label: string;
  en_espera: boolean;
  ciclo: number;
  /** Solo mientras se investiga. */
  investigador_nombre: string | null;
  /** Qué sigue y a quién le toca; null si terminó. */
  turno: TurnoReclamo | null;
  /** Día en que reclamó el cliente, AAAA-MM-DD. */
  fecha_reclamo: string;
  registrado_por: number;
  registrado_por_nombre: string;
  created_at: string;
}

export interface EvidenciaReclamo {
  id: number;
  ciclo: number;
  etapa: EtapaReclamo;
  nombre_archivo: string;
  descripcion: string;
  activo: boolean;
  creado_por: number;
  creado_por_nombre: string;
  created_at: string;
}

export interface InvestigacionReclamo {
  id: number;
  ciclo: number;
  investigador: number;
  investigador_nombre: string;
  estado: "en_curso" | "observada" | "concluida";
  estado_label: string;
  causa: CausaReclamo | "";
  causa_label: string;
  conclusion: string;
  procede: boolean | null;
  fecha_inicio: string;
  fecha_conclusion: string | null;
}

export interface TareaReclamo {
  id: number;
  descripcion: string;
  responsable: number;
  responsable_nombre: string;
  fecha_compromiso: string;
  estado: "pendiente" | "completada" | "cancelada";
  fecha_realizada: string | null;
  /** Qué se hizo o, si se canceló, por qué. */
  resultado: string;
}

export interface SolucionReclamo {
  id: number;
  ciclo: number;
  investigacion_ciclo: number;
  responsable: number;
  responsable_nombre: string;
  estado: "pendiente" | "ejecutada" | "descartada";
  estado_label: string;
  tipo: TipoSolucion;
  tipo_label: string;
  descripcion: string;
  fecha_compromiso: string;
  referencia: string;
  resultado: string;
  fecha_ejecucion: string | null;
  motivo_descarte: string;
  conformidad: "pendiente" | "conforme" | "no_conforme" | "sin_respuesta";
  conformidad_label: string;
  conformidad_fecha: string | null;
  conformidad_medio: CanalReclamo | "";
  conformidad_detalle: string;
  acciones: TareaReclamo[];
}

export interface Involucrado {
  /** null: la ejecutiva del cliente, que se deduce del motivo y no se puede retirar. */
  id: number | null;
  usuario: number;
  nombre: string;
  motivo: string;
}

export interface Persona {
  id: number;
  nombre: string;
  roles: string[];
}

export interface Reclamo extends ReclamoLista {
  contacto: number | null;
  contacto_nombre: string | null;
  pedido_detalle: number | null;
  producto: number | null;
  solicitud_comercial: number | null;
  descripcion: string;
  canal: CanalReclamo;
  cantidad_afectada: string | null;
  unidad_afectada: UnidadReclamo | "";
  espera_motivo: string;
  espera_desde: string | null;
  investigaciones: InvestigacionReclamo[];
  soluciones: SolucionReclamo[];
  /** Solo en verificación. `falta_para_sin_respuesta` vacío: ya se puede registrar que no respondió. */
  verificacion: { sin_respuesta_desde: string; intentos: number; falta_para_sin_respuesta: string } | null;
  involucrados: Involucrado[];
  /** La ejecutiva a cargo está involucrada: solo Gerencia termina el reclamo. */
  decide_gerencia: boolean;
  /** Llamadas o visitas agendadas por el reclamo; se gestionan en Mi agenda. */
  actividades: { id: number; tipo: TipoActividad; descripcion: string; fecha_programada: string; estado: string; estado_label: string; resultado: string }[];
  /** Hay un conflicto de interés o falta investigador: nadie más puede seguir hasta que Gerencia designe. */
  requiere_gerencia: boolean;
  cliente_informado_en: string | null;
  cliente_informado_medio: CanalReclamo | "";
  motivo_cierre: string;
  fecha_cierre: string | null;
  cerrado_por: number | null;
  cerrado_por_nombre: string | null;
  evidencias: EvidenciaReclamo[];
  acciones_permitidas: AccionReclamo[];
  updated_at: string;
}

/** Lo que se puede corregir; el cliente no cambia después del registro. */
export type DatosReclamo = Pick<Reclamo,
  | "contacto" | "pedido" | "pedido_detalle" | "producto" | "opcion" | "descripcion" | "fecha_reclamo"
  | "canal" | "prioridad" | "cantidad_afectada" | "unidad_afectada">;

export interface AltaReclamo extends DatosReclamo {
  cuenta_comercial: number;
  evidencias: File[];
  /** Persona de la empresa por la que se reclama. */
  involucrado: number | null;
}

export interface Conclusion {
  causa: CausaReclamo | "";
  conclusion: string;
  procede: boolean | null;
}

export interface EventoReclamo {
  id: number;
  ciclo: number;
  etapa: EtapaReclamo | "";
  accion: string;
  estado_anterior: EstadoReclamo | "";
  estado_nuevo: EstadoReclamo;
  detalle: string;
  datos: Record<string, unknown>;
  usuario: number;
  usuario_nombre: string;
  fecha: string;
}

export interface CifraReclamos {
  clave: string | number;
  nombre: string;
  total: number;
}

/** De los reclamos recibidos en un período. Los anulados solo entran en `anulados`. */
export interface IndicadoresReclamos {
  total: number;
  abiertos: number;
  cerrados: number;
  no_procede: number;
  anulados: number;
  /** Desde que reclamó el cliente hasta el cierre; null si todavía no terminó ninguno. */
  dias_promedio: number | null;
  dias_mediana: number | null;
  reaperturas: { reabiertos: number; no_conformes: number; reclamos: number };
  /** Por categoría. */
  motivos: CifraReclamos[];
  /** Los motivos concretos más repetidos. */
  opciones: CifraReclamos[];
  sin_opcion: number;
  dirigidos: CifraReclamos[];
  causas: CifraReclamos[];
  sin_causa: number;
  productos: CifraReclamos[];
  sin_producto: number;
  clientes: CifraReclamos[];
  conformidad: CifraReclamos[];
}
