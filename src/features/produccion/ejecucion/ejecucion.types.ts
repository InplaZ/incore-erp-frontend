/** Tipos de la API /produccion/ejecucion/ y de las acciones de ruta y etapas. */
import type { IdBasico, Maquina } from "../programacion/programacion.types";
import type { Bobina } from "../wip/wip.types";

export type PasoId = "crear_ruta" | "aprobar" | "iniciar" | "producir" | "calidad" | "entregar" | "recibir" | "completada";
/** Lo que toca hacer en una etapa; «esperar» es que la anterior aún no entregó nada. */
export type PasoEtapa = "iniciar" | "producir" | "calidad" | "recibir" | "esperar";
export type Unidad = "kg" | "unidad";
export type ResultadoCalidad = "aprobado" | "observado" | "rechazado";

export interface Operacion {
  id: number;
  numero: number;
  clave: string;
  etapa: string;
  estado: "pendiente" | "en_proceso" | "completada";
  equipo: Maquina;
  /** Máquina del cronograma publicado, solo si es distinta de la asignada. */
  maquina_programada: Maquina | null;
  /** ID que se está haciendo en su máquina; solo mientras la etapa está pendiente. */
  ocupada_por: string | null;
  /** Tiene una parada abierta en Registro por área. */
  detenida: boolean;
  iniciada_en: string | null;
  finalizada_en: string | null;
  /** Motivo escrito al finalizar; obligatorio si faltan kg para el objetivo. */
  motivo_cierre: string;
  unidad_sugerida: Unidad;
  /** El ID se vende por kilo: un registro en unidades necesita también los kg. */
  requiere_peso: boolean;
  registros: number;
  /** null si algún registro en unidades no tiene peso. */
  kg_producidos: string | null;
  unidades_producidas: string | null;
  kg_merma: string | null;
  /** null si a la etapa no le queda nada por hacer. */
  paso: PasoEtapa | null;
  /** Mezcla del ID; solo en Extrusión como primera etapa. */
  mezcla: {
    /** Recibida y sin usar. null si nunca recibió mezcla. */
    disponible: string | null;
    en_transito: string;
    /** Motivo por el que todavía no puede iniciar. */
    impide_iniciar: string | null;
  } | null;
  /** Material que recibe y entrega. null en kg: hay registros sin peso, o no aplica a la etapa. */
  wip: {
    /** Área que sigue o, en la última etapa, Almacenes. */
    destino: string;
    a_almacenes: boolean;
    /** `destino` es un refilado o rebobinado que pide la OT. */
    es_proceso?: boolean;
    /** Refilado y rebobinado a los que se puede mandar lo que salió con un defecto. */
    puede_agregar?: string[];
    /** Kg que Almacenes aceptó y kg que faltaron al recibir, sin aclarar. */
    aceptado: string;
    por_aclarar: string;
    falta_entregar: boolean;
    recibido: string | null;
    /** Lo recibido menos lo que salió a otra área sin trabajar. */
    material?: string | null;
    por_recibir: string;
    por_procesar: string | null;
    entregado: string;
    en_transito: string;
    por_entregar: string | null;
    puede_entregar: boolean;
    requiere_visto_bueno: boolean;
    /** Terminado y sin entregar todo a Almacenes: lo anotado todavía se puede corregir. */
    puede_corregir?: boolean;
    /** Material de la etapa que está en otra área: en un proceso de la OT (`previsto`), en uno que mandó el Jefe por un defecto (`agregado`) o fuera de la ruta. */
    de_paso: Array<{ area: { id: number; nombre: string }; sin_procesar: boolean; kg: string; motivo: string; previsto?: boolean; agregado?: boolean }>;
  };
  /** Última inspección vigente; null si aún no hay o si ese rechazo ya se reabrió. */
  calidad_final: { resultado: ResultadoCalidad; observaciones: string; usuario: string; fecha: string } | null;
  /** Lo que Almacenes devolvió con el ID terminado; mientras siga ahí se puede volver a producir. */
  rechazo_almacenes?: { numero: string; kg: string; motivo: string; usuario: string; fecha: string } | null;
  /** De la más reciente a la más antigua. */
  reaperturas: Array<{ id: number; motivo: string; rechazo: string; usuario: string; fecha: string }>;
}

export interface IdEjecucion extends IdBasico {
  lote: string | null;
  revision_comercial: "pendiente" | "aceptada" | "rechazada";
  revision_comercial_label: string;
  paso: PasoId;
  paso_label: string;
  /** Falta que Comercial acepte la orden o que Almacenes homologue el producto. */
  bloqueo: string | null;
  operacion_actual: number | null;
  operaciones: Operacion[];
}

export interface Permisos {
  puede_gestionar: boolean;
  puede_ejecutar: boolean;
}

export interface EjecucionListado extends Permisos {
  ids: IdEjecucion[];
}

/** Lo que decide quien revisa. Con `proceso`, las bobinas o los kg indicados se refilan o rebobinan antes de seguir. */
export interface RevisionCalidad {
  resultado: ResultadoCalidad;
  observaciones: string;
  proceso?: "refilado" | "rebobinado";
  bobinas?: number[];
  kg?: string;
}

export interface OperacionDetalle extends Operacion {
  /** Las que siguen en la etapa, al revisar la calidad. Vacío: se manda por kilos. */
  bobinas?: Bobina[];
  resultados: Array<{
    id: number;
    lote: string;
    cantidad: string;
    unidad: string;
    peso_kg: string | null;
    bobinas: number;
    fecha: string;
    observaciones: string;
  }>;
  mermas: Array<{
    id: number;
    clasificacion: string;
    cantidad: string;
    unidad: string;
    fecha: string;
    usuario: string;
    observaciones: string;
  }>;
  /** Máquinas viables; solo mientras la etapa está pendiente. */
  alternativas: Array<Maquina & { recomendada: boolean; ocupada_por: string | null }>;
}

/** Etapa después de la que va cada proceso; vacío si no va. Son procesos, no áreas. */
export type EtapaPrevia = "extrusion" | "flexografia";
export interface ProcesosRuta {
  refilado: "" | EtapaPrevia;
  /** Al imprimir dos caras, puede ir entre una y otra. */
  rebobinado: "" | EtapaPrevia | "flexografia_cara_1";
  /** Si los dos van después de la misma etapa, se rebobina antes de refilar. */
  rebobinado_primero?: boolean;
}

export interface IdEjecucionDetalle extends Omit<IdEjecucion, "operaciones">, Permisos {
  /** null si la OT no tiene parámetros de Extrusión donde guardarlos. */
  procesos?: ProcesosRuta | null;
  dos_caras?: boolean;
  operaciones: OperacionDetalle[];
}

export interface RegistroMerma {
  cantidad: string;
  unidad_medida: "kg";
  clasificacion: string;
  observaciones?: string;
}

export interface Respuesta {
  exito: boolean;
  mensaje: string;
  /** Registro creado o modificado, si la acción lo devuelve. */
  id?: number;
  /** Traspaso creado o cerrado: con esto se abre su comprobante. */
  entrega?: number;
  /** Nota NEPA creada o cerrada. */
  nota?: number;
  numero?: string;
}
