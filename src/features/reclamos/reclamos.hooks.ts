import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ApiQueryParams } from "@/api/api.types";
import { AppError } from "@/app/errors/app-error";
import { pedidosApi } from "@/features/comercial/comercial.api";
import { comercialQueryKeys } from "@/features/comercial/comercial.hooks";

import { categoriasReclamoApi, reclamosApi } from "./reclamos.api";
import { conTipo } from "./reclamos.model";
import type { AltaReclamo, CategoriaReclamo, Conclusion, DatosReclamo, EvidenciaReclamo, Reclamo } from "./reclamos.types";

export const reclamosQueryKeys = {
  all: ["reclamos"] as const,
  listas: () => [...reclamosQueryKeys.all, "lista"] as const,
  detalle: (id: number) => [...reclamosQueryKeys.all, "detalle", id] as const,
  historial: (id: number) => [...reclamosQueryKeys.all, "historial", id] as const,
  categorias: () => [...reclamosQueryKeys.all, "categorias"] as const,
  personas: () => [...reclamosQueryKeys.all, "personas"] as const,
  responsables: () => [...reclamosQueryKeys.all, "responsables"] as const,
  asignables: (id: number) => [...reclamosQueryKeys.all, "asignables", id] as const,
  archivo: (evidencia: number) => [...reclamosQueryKeys.all, "archivo", evidencia] as const,
};

export function useReclamos(params: ApiQueryParams, enabled = true) {
  return useQuery({
    queryKey: [...reclamosQueryKeys.listas(), params],
    queryFn: () => reclamosApi.list(params),
    enabled,
    // Al cambiar de página o escribir se mantiene lo anterior: la tabla no parpadea.
    placeholderData: keepPreviousData,
  });
}

export function useReclamo(id: number) {
  return useQuery({
    queryKey: reclamosQueryKeys.detalle(id),
    queryFn: () => reclamosApi.get(id),
    enabled: id > 0,
    // Si no existe, insistir solo demora el aviso.
    retry: (intentos, error) => intentos < 2 && !(error instanceof AppError && error.code === "NOT_FOUND"),
  });
}

export function useHistorialReclamo(id: number) {
  return useQuery({ queryKey: reclamosQueryKeys.historial(id), queryFn: () => reclamosApi.historial(id), enabled: id > 0 });
}

/** Los hechos principales de los reclamos de un cliente, para su historial. */
export function useLineaTiempoReclamos(cliente: number) {
  // Dentro de «listas»: se actualiza con cualquier acción sobre un reclamo.
  return useQuery({ queryKey: [...reclamosQueryKeys.listas(), "linea-tiempo", cliente], queryFn: () => reclamosApi.lineaTiempoDeCliente(cliente), enabled: cliente > 0 });
}

export function useIndicadoresReclamos(params: ApiQueryParams) {
  return useQuery({ queryKey: [...reclamosQueryKeys.listas(), "indicadores", params], queryFn: () => reclamosApi.indicadores(params), placeholderData: keepPreviousData });
}

/** Todas, también las desactivadas: los reclamos que las usan las siguen mostrando. */
export function useCategoriasReclamo() {
  return useQuery({ queryKey: reclamosQueryKeys.categorias(), queryFn: categoriasReclamoApi.list });
}

/** Recibe la llamada a hacer; todas devuelven la categoría actualizada. */
export function useCambiarCategorias() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (llamada: (api: typeof categoriasReclamoApi) => Promise<CategoriaReclamo>) => llamada(categoriasReclamoApi),
    onSettled: () => queryClient.invalidateQueries({ queryKey: reclamosQueryKeys.categorias() }),
  });
}

/** Usuarios activos, para indicar quién está involucrado. */
export function usePersonas(enabled: boolean) {
  return useQuery({ queryKey: reclamosQueryKeys.personas(), queryFn: reclamosApi.personas, enabled });
}

/** Quiénes pueden encargarse de una solución. */
export function useResponsables(enabled: boolean) {
  return useQuery({ queryKey: reclamosQueryKeys.responsables(), queryFn: reclamosApi.responsables, enabled });
}

/** Quiénes pueden investigar este reclamo. Siempre se vuelve a pedir: depende de los conflictos vigentes. */
export function useAsignables(id: number, enabled: boolean) {
  return useQuery({ queryKey: reclamosQueryKeys.asignables(id), queryFn: () => reclamosApi.asignables(id), enabled, staleTime: 0 });
}

/** Los pedidos de un cliente, del más reciente al más antiguo. */
export function usePedidosDeCliente(cliente: number | null) {
  return useQuery({
    queryKey: [...reclamosQueryKeys.all, "pedidos-cliente", cliente],
    queryFn: () => pedidosApi.list({ cuenta_comercial: cliente, page_size: 100 }),
    enabled: cliente !== null,
  });
}

export function useArchivoEvidencia(reclamo: number, evidencia: EvidenciaReclamo, enabled = true) {
  return useQuery({ ...archivoDe(reclamo, evidencia), enabled });
}

/** Un archivo nunca cambia: una vez descargado no se vuelve a pedir. */
export const archivoDe = (reclamo: number, evidencia: EvidenciaReclamo) => ({
  queryKey: reclamosQueryKeys.archivo(evidencia.id),
  queryFn: async () => conTipo(await reclamosApi.descargarEvidencia(reclamo, evidencia.id), evidencia.nombre_archivo),
  staleTime: Infinity,
  retry: false,
});

/** Todas las acciones devuelven el reclamo actualizado. */
function useAccion<T>(accion: (datos: T) => Promise<Reclamo>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSuccess: (reclamo) => {
      queryClient.setQueryData(reclamosQueryKeys.detalle(reclamo.id), reclamo);
      void queryClient.invalidateQueries({ queryKey: reclamosQueryKeys.listas() });
      void queryClient.invalidateQueries({ queryKey: reclamosQueryKeys.historial(reclamo.id) });
    },
  });
}

export const useRegistrarReclamo = () => useAccion((datos: AltaReclamo) => reclamosApi.create(datos));
export const useCorregirReclamo = () =>
  useAccion(({ id, datos }: { id: number; datos: DatosReclamo }) => reclamosApi.update(id, datos));
export const useAnularReclamo = () =>
  useAccion(({ id, motivo }: { id: number; motivo: string }) => reclamosApi.anular(id, motivo));
export const useAgregarEvidencia = () =>
  useAccion(({ id, archivo, descripcion }: { id: number; archivo: File; descripcion: string }) =>
    reclamosApi.agregarEvidencia(id, archivo, descripcion));
export const useRetirarEvidencia = () =>
  useAccion(({ id, evidencia }: { id: number; evidencia: number }) => reclamosApi.retirarEvidencia(id, evidencia));
export const useAccionReclamo = () =>
  useAccion(({ id, ruta, datos }: { id: number; ruta: string; datos: Record<string, unknown> }) => reclamosApi.accion(id, ruta, datos));
export const useGuardarAvance = () =>
  useAccion(({ id, datos }: { id: number; datos: Conclusion }) => reclamosApi.guardarAvance(id, datos));
export const useCorregirSolucion = () =>
  useAccion(({ id, datos }: { id: number; datos: Record<string, unknown> }) => reclamosApi.corregirSolucion(id, datos));
/** Además del reclamo, actualiza Mi agenda y las actividades del cliente. */
export function useAgendarPorReclamo() {
  const queryClient = useQueryClient();
  const agendar = useAccionReclamo();
  return async (id: number, datos: Record<string, unknown>) => {
    await agendar.mutateAsync({ id, ruta: "agendar", datos });
    void queryClient.invalidateQueries({ queryKey: comercialQueryKeys.actividades() });
  };
}
