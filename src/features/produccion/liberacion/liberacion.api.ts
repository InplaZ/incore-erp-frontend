import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/api.config";
import type { Respuesta } from "../ejecucion/ejecucion.types";
import type { DatosHomologacion, LiberacionListado } from "./liberacion.types";

const ORDENES = "/produccion/ordenes-produccion/";

export const liberacionApi = {
  listar: () => api.get<LiberacionListado>("/produccion/liberacion/"),
  homologar: (ordenId: number, datos: DatosHomologacion) =>
    api.post<Respuesta>(`${ORDENES}${ordenId}/homologar/`, datos),
};

// Bajo ["produccion"]: useAccionEjecucion la refresca junto con Ejecución y Seguimiento.
export function useLiberacion() {
  return useQuery({ queryKey: ["produccion", "liberacion"], queryFn: liberacionApi.listar, refetchInterval: 30_000 });
}
