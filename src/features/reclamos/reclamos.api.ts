import { api } from "@/api/api.config";
import type { ApiQueryParams } from "@/api/api.types";
import type { EventoLineaTiempo, PaginatedResponse } from "@/features/comercial/comercial.types";

import type { AltaReclamo, CategoriaReclamo, Conclusion, DatosReclamo, EventoReclamo, IndicadoresReclamos, NuevaCategoria, Persona, Reclamo, ReclamoLista } from "./reclamos.types";

const URL = "/reclamo/reclamos/";
const CATEGORIAS = "/reclamo/categorias/";
// Varias fotos por una conexión lenta tardan más que una consulta.
const CON_ARCHIVOS = { config: { timeout: 120_000 } };

export const categoriasReclamoApi = {
  list: () => api.get<CategoriaReclamo[]>(CATEGORIAS),
  crear: (datos: NuevaCategoria) => api.post<CategoriaReclamo>(CATEGORIAS, datos),
  activar: (id: number, activa: boolean) => api.patch<CategoriaReclamo>(`${CATEGORIAS}${id}/`, { activa }),
  crearOpcion: (id: number, nombre: string, afecta_producto: boolean) => api.post<CategoriaReclamo>(`${CATEGORIAS}${id}/opciones/`, { nombre, afecta_producto }),
  activarOpcion: (id: number, opcion: number, activa: boolean) =>
    api.patch<CategoriaReclamo>(`${CATEGORIAS}${id}/opciones/${opcion}/`, { activa }),
};

export const reclamosApi = {
  list: (params?: ApiQueryParams) => api.get<PaginatedResponse<ReclamoLista>>(URL, { params }),
  get: (id: number) => api.get<Reclamo>(`${URL}${id}/`),
  historial: (id: number) => api.get<EventoReclamo[]>(`${URL}${id}/historial/`),

  lineaTiempoDeCliente: (cuenta: number) => api.get<EventoLineaTiempo[]>(`${URL}linea-tiempo/`, { params: { cuenta_comercial: cuenta } }),
  indicadores: (params: ApiQueryParams) => api.get<IndicadoresReclamos>(`${URL}indicadores/`, { params }),
  personas: () => api.get<Persona[]>(`${URL}personas/`),
  responsables: () => api.get<Persona[]>(`${URL}responsables/`),
  asignables: (id: number) => api.get<Persona[]>(`${URL}${id}/asignables/`),

  create: ({ evidencias, ...datos }: AltaReclamo) => {
    const form = new FormData();
    Object.entries(datos).forEach(([campo, valor]) => {
      if (valor !== null && valor !== "") form.append(campo, String(valor));
    });
    evidencias.forEach((archivo) => form.append("evidencias", archivo));
    return api.post<Reclamo>(URL, form, CON_ARCHIVOS);
  },
  update: (id: number, datos: DatosReclamo) => api.patch<Reclamo>(`${URL}${id}/`, datos),
  anular: (id: number, motivo: string) => api.post<Reclamo>(`${URL}${id}/anular/`, { motivo }),

  /** Acciones de cada etapa; cada una es una ruta del reclamo. */
  accion: (id: number, ruta: string, datos: Record<string, unknown>) => api.post<Reclamo>(`${URL}${id}/${ruta}/`, datos),
  corregirSolucion: (id: number, datos: Record<string, unknown>) => api.patch<Reclamo>(`${URL}${id}/solucion/`, datos),
  guardarAvance: (id: number, datos: Conclusion) => api.patch<Reclamo>(`${URL}${id}/investigacion/`, datos),

  agregarEvidencia: (id: number, archivo: File, descripcion: string) => {
    const form = new FormData();
    form.append("archivo", archivo);
    form.append("descripcion", descripcion);
    return api.post<Reclamo>(`${URL}${id}/evidencias/`, form, CON_ARCHIVOS);
  },
  retirarEvidencia: (id: number, evidencia: number) =>
    api.post<Reclamo>(`${URL}${id}/evidencias/${evidencia}/desactivar/`, {}),
  descargarEvidencia: (id: number, evidencia: number) =>
    api.get<Blob>(`${URL}${id}/evidencias/${evidencia}/descargar/`, { config: { responseType: "blob", timeout: 120_000 } }),
};
