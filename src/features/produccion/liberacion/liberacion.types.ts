import type { CambiosOT } from "@/features/comercial/comercial.types";
import type { IdEjecucion, Respuesta } from "../ejecucion/ejecucion.types";

export type PasoOrden = "homologar" | "no_homologado" | "lista";
export type EstadoRevision = "pendiente" | "aceptada" | "rechazada";
export type EstadoHomologacion = "pendiente" | "homologado" | "rechazado";

/** Lo que le falta al pedido para ser Oficial, contando el producto de la orden. */
export interface FaltaParaOficial {
  oficial: boolean;
  homologar: Array<{ producto: number | null; nombre: string }>;
  /** Números de las OT que la ejecutiva todavía no aprobó. */
  aprobar: string[];
  /** Productos con cantidad que aún no está en una OT. */
  sin_orden: string[];
}

export interface OrdenLiberacion {
  orden_produccion: IdEjecucion["orden_produccion"];
  pedido: IdEjecucion["pedido"];
  producto: IdEjecucion["producto"];
  objetivo: string;
  kg_objetivo: string | null;
  kilos_a_producir?: string | null;
  ruta: string[];
  lote: string;
  observaciones: string;
  ficha: Array<{ campo: string; valor: string }>;
  paso: PasoOrden;
  paso_label: string;
  revision: { estado: EstadoRevision; usuario: string; fecha: string | null; observaciones: string; motivo_reenvio: string };
  cambios: CambiosOT;
  falta_para_oficial: FaltaParaOficial;
  /** null si el detalle no tiene un producto de catálogo que se pueda homologar. */
  homologacion: {
    producto: { id: number; codigo: string; nombre: string };
    estado: EstadoHomologacion;
    numero: string;
    usuario: string;
    fecha: string | null;
    observaciones: string;
    impreso: boolean;
    /** Foto o arte cargado en Productos. */
    imagen: string | null;
  } | null;
}

export interface LiberacionListado {
  puede_homologar: boolean;
  /** Vacío si todavía no se homologó ninguno. */
  ultimo_numero: string;
  ordenes: OrdenLiberacion[];
}

export interface DatosHomologacion {
  decision: "homologar" | "rechazar";
  numero?: string;
  observaciones?: string;
}

export interface RespuestaHomologacion extends Respuesta {
  pedidos_oficiales: string[];
}

export interface NumeroConsultado {
  numero: string;
  /** Nombre del producto que ya lo tiene; null si está libre. */
  usado_por: string | null;
}
