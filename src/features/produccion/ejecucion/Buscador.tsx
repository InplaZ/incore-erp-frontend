/** Buscador de arriba: a lo que encuentra ResultadosBusqueda le suma las órdenes de trabajo. Solo las consulta mientras está abierto. */
import { Factory } from "lucide-react";

import ResultadosBusqueda, { type PaginaBusqueda } from "@/features/busqueda/ResultadosBusqueda";
import { mensajeError, normalizar } from "../programacion/programacion.model";
import { useEjecucion } from "./ejecucion.hooks";
import { filtrarIds, nombreProducto } from "./ejecucion.model";

const MAXIMO = 6;

export function Buscador({ texto, paginas, onElegir }: { texto: string; paginas: PaginaBusqueda[]; onElegir: () => void }) {
  const q = useEjecucion();
  const todos = q.data?.ids ?? [];
  // Primero los pendientes; los terminados también se buscan.
  const ids = normalizar(texto) ? [...filtrarIds(todos, null, texto), ...filtrarIds(todos, "terminado", texto)] : [];
  const demas = ids.length - MAXIMO;
  const aviso = q.isLoading ? "Buscando trabajos…"
    : q.error && !q.data ? `No se pudieron buscar los trabajos. ${mensajeError(q.error)}`
      : demas > 0 ? `${demas === 1 ? "Hay 1 trabajo más" : `Hay ${demas} trabajos más`}: escribe más letras para afinar la búsqueda.` : undefined;

  return <ResultadosBusqueda texto={texto} paginas={paginas} onElegir={onElegir} avisoTrabajos={aviso} trabajos={ids.slice(0, MAXIMO).map(id => ({
    clave: `trabajo-${id.orden_produccion.id}`, ruta: `/produccion/ejecucion?id=${id.orden_produccion.id}`, icono: <Factory className="size-5" />,
    titulo: id.orden_produccion.numero, detalle: [nombreProducto(id.producto), id.pedido?.cliente].filter(Boolean).join(" · "),
  }))} />;
}
