import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/api.config";
import type { DatosHomologacion, LiberacionListado, NumeroConsultado, RespuestaHomologacion } from "./liberacion.types";

const ORDENES = "/produccion/ordenes-produccion/";
// Bajo ["produccion"]: useAccionEjecucion las refresca junto con Ejecución y Seguimiento.
const KEY = ["produccion", "liberacion"] as const;

export const liberacionApi = {
  listar: () => api.get<LiberacionListado>("/produccion/liberacion/"),
  numero: (numero: string, producto: number) =>
    api.get<NumeroConsultado>("/produccion/liberacion/numero/", { params: { numero, producto } }),
  homologar: (ordenId: number, datos: DatosHomologacion) =>
    api.post<RespuestaHomologacion>(`${ORDENES}${ordenId}/homologar/`, datos),
};

export function useLiberacion() {
  return useQuery({ queryKey: KEY, queryFn: liberacionApi.listar, refetchInterval: 30_000 });
}

/** De quién es el número que se está escribiendo. */
export function useNumero(numero: string, producto: number) {
  return useQuery({
    queryKey: [...KEY, "numero", numero, producto],
    queryFn: () => liberacionApi.numero(numero, producto),
    enabled: numero !== "",
    retry: false,
  });
}
