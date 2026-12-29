import type { CambiosOT } from "@/features/comercial/comercial.types";
import type { IdEjecucion } from "../ejecucion/ejecucion.types";

export type PasoOrden = "homologar" | "no_homologado" | "lista";
export type EstadoRevision = "pendiente" | "aceptada" | "rechazada";
export type EstadoHomologacion = "pendiente" | "homologado" | "rechazado";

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
  /** null si el detalle no tiene un producto de catálogo que se pueda homologar. */
  homologacion: {
    producto: { id: number; codigo: string; nombre: string };
    estado: EstadoHomologacion;
    numero: string;
    usuario: string;
    fecha: string | null;
    observaciones: string;
    impreso: boolean;
  } | null;
}

export interface LiberacionListado {
  puede_homologar: boolean;
  ordenes: OrdenLiberacion[];
}

export interface DatosHomologacion {
  decision: "homologar" | "rechazar";
  numero?: string;
  observaciones?: string;
}
