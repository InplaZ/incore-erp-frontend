import { COLOR_ESTADO, nombreEstado, PRIORIDADES } from "../reclamos.model";
import type { ReclamoLista } from "../reclamos.types";

const BASE = "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium text-foreground";

export const EtiquetaEstado = ({ reclamo }: { reclamo: ReclamoLista }) =>
  <span className={`${BASE} ${COLOR_ESTADO[reclamo.estado]}`}>{nombreEstado(reclamo)}{reclamo.en_espera && " · En espera"}</span>;

/** Solo lo que se sale de lo normal: si todo lleva etiqueta, ninguna llama la atención. */
export const EtiquetaPrioridad = ({ reclamo: { prioridad } }: { reclamo: ReclamoLista }) =>
  prioridad === "alta" || prioridad === "urgente"
    ? <span className={`${BASE} ${prioridad === "urgente" ? "bg-destructive/15" : "bg-orange-500/15"}`}>{PRIORIDADES[prioridad]}</span>
    : null;
