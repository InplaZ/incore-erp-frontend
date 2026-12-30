import { useMemo } from "react";
import { useLocation } from "react-router-dom";

/** Pantalla a la que vuelve la oferta al salir. */
export interface Regreso { ruta: string; nombre: string }
export interface EstadoRegreso { regreso?: Regreso }

const LISTADO: Regreso = { ruta: "/requerimientoListPage", nombre: "Ofertas comerciales" };

/** Va en los enlaces a una oferta: abierta desde Mi agenda, vuelve ahí, con la misma pestaña y búsqueda. */
export function useEstadoRegreso(): EstadoRegreso | undefined {
  const { pathname, search } = useLocation();
  return pathname === "/agenda" ? { regreso: { ruta: `${pathname}${search}`, nombre: "Mi agenda" } } : undefined;
}

/** `estado` se pasa en cada navegación dentro de la oferta, para no perder de dónde se vino. */
export function useRegreso() {
  const regreso = (useLocation().state as EstadoRegreso | null)?.regreso;
  return useMemo(() => ({ regreso: regreso ?? LISTADO, estado: regreso ? { regreso } : null }), [regreso]);
}
