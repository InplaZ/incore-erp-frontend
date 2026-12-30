/**
 * Seguimiento de producción (antes «Pedidos e IDs»): en qué área está cada pedido y si llega a tiempo.
 *
 * Datos: `/comercial/pedidos/seguimiento-produccion/` (sin cambios en backend).
 * Se trae la cartera completa del rango de entrega elegido y el resto
 * (plazo, búsqueda, totales y paginación) se resuelve en el navegador.
 */
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, RefreshCw, Search } from "lucide-react";

import { CATEGORIA } from "@/app/config/categorias";
import { useAuthStore } from "@/app/store/auth.store";
import { LoadingState } from "@/components/ui/States";
import PdfPreviewModal from "@/features/productos/PDFPreViewModal";
import { ejecucionApi } from "./ejecucion/ejecucion.api";
import { useAccionEjecucion } from "./ejecucion/ejecucion.hooks";
import { mensajeError } from "./programacion/programacion.model";
import { useCarteraPedidosIdsCompleta } from "./pedidos-ids.hooks";
import { AgregarIdModal } from "./pedidos-ids/AgregarIdModal";
import { CorteModal } from "./pedidos-ids/CorteModal";
import { PedidosIdsKpis } from "./pedidos-ids/PedidosIdsKpis";
import { PedidosIdsTabla } from "./pedidos-ids/PedidosIdsTabla";
import { generarPdfSeguimientoPedido } from "./pedidos-ids/pedidos-ids-pdf";
import {
  PERIODO_LABEL, filtrarCartera, ordenarPorUrgencia, rangoEntrega, resumenPorEstado, resumenPorRiesgo,
  type EstadoFiltro, type PeriodoEntrega, type RiesgoFiltro,
} from "./pedidos-ids/pedidos-ids.model";
import type { PedidoIdsProducto } from "./pedidos-ids.types";
import "./pedidos-ids/pedidos-ids.css";

const POR_PAGINA = 15;
const BOTON = "inline-flex h-10 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";

function hoyIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function PedidosIdsPage() {
  const navigate = useNavigate();
  const { id: routePedidoId } = useParams();
  const pedidoRuta = routePedidoId ? Number(routePedidoId) : undefined;

  const user = useAuthStore(state => state.user);
  const roles = useAuthStore(state => state.roles);
  const hasCreatePermission = useAuthStore(state => state.hasPermission("add_ordenproduccion"));
  const canCreateId = roles.some(role => role.name === "Jefe de Producción") || hasCreatePermission;
  const canChangeOrden = useAuthStore(state => state.hasPermission("change_ordenproduccion"));
  const canCrearRuta = roles.some(role => role.name === "Jefe de Producción") || canChangeOrden;
  const accionRuta = useAccionEjecucion();
  const nombreUsuario = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.username || "";

  // Filtros
  const [periodo, setPeriodo] = useState<PeriodoEntrega>("todos");
  const [rango, setRango] = useState<{ desde: string; hasta: string }>({ desde: "", hasta: "" });
  const [riesgo, setRiesgo] = useState<RiesgoFiltro>("");
  const [estado, setEstado] = useState<EstadoFiltro>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [page, setPage] = useState(1);

  const [abiertos, setAbiertos] = useState<Set<number>>(() => new Set(pedidoRuta ? [pedidoRuta] : []));

  // Modales y mensajes
  const [agregarIdPara, setAgregarIdPara] = useState<number | null>(null);
  const [cortePara, setCortePara] = useState<PedidoIdsProducto | null>(null);
  const [vistaPdf, setVistaPdf] = useState<{ pdf: Blob; nombre: string } | null>(null);
  const [feedback, setFeedback] = useState("");

  const hoy = hoyIso();
  const params = useMemo(
    () => rangoEntrega(periodo, new Date(`${hoy}T00:00:00`), rango),
    [periodo, rango, hoy],
  );
  const { data, isLoading, isError, error, isFetching, refetch, dataUpdatedAt } = useCarteraPedidosIdsCompleta(params);

  const cartera = useMemo(() => {
    const all = data?.results ?? [];
    return ordenarPorUrgencia(pedidoRuta ? all.filter(p => p.id === pedidoRuta) : all);
  }, [data, pedidoRuta]);

  // Las tarjetas siguen a la búsqueda; estado y riesgo se pueden combinar.
  const encontrados = useMemo(() => filtrarCartera(cartera, { estado: "todos", riesgo: "", busqueda, mostrarFinalizados: true }), [cartera, busqueda]);
  const porEstado = useMemo(() => resumenPorEstado(encontrados), [encontrados]);
  const porRiesgo = useMemo(() => resumenPorRiesgo(encontrados), [encontrados]);
  const visibles = filtrarCartera(encontrados, { estado, riesgo, busqueda: "", mostrarFinalizados: true });

  const pageCount = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
  const currentPage = Math.min(page, pageCount);
  const desde = (currentPage - 1) * POR_PAGINA;
  const pagina = visibles.slice(desde, desde + POR_PAGINA);
  const pedidoAgregarId = agregarIdPara === null ? null : cartera.find(p => p.id === agregarIdPara) ?? null;

  const resetPage = () => setPage(1);

  const todosAbiertos = pagina.length > 0 && pagina.every(p => abiertos.has(p.id));
  const abrir = (id: number) => setAbiertos(actuales => {
    const siguiente = new Set(actuales);
    if (!siguiente.delete(id)) siguiente.add(id);
    return siguiente;
  });

  const verPdf = (pedidoId: number, idId?: number) => {
    const pedido = cartera.find(p => p.id === pedidoId);
    if (!pedido) return;
    try {
      setVistaPdf(generarPdfSeguimientoPedido(pedido, { idId, generadoPor: nombreUsuario || undefined }));
    } catch (cause) {
      setFeedback(cause instanceof Error ? `No se pudo generar el PDF: ${cause.message}` : "No se pudo generar el PDF.");
    }
  };

  if (isLoading) return <LoadingState message="Cargando pedidos…" />;

  const actualizado = dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <main className={`${CATEGORIA.produccion} mx-auto w-full max-w-[1600px] space-y-3 text-foreground`}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="mr-auto text-xl font-bold">{pedidoRuta ? "Detalle del pedido" : "Seguimiento de producción"}</h1>
        {pedidoRuta && (
          <button type="button" className={BOTON} onClick={() => navigate("/produccion/pedidos-ids")}><ArrowLeft className="h-4 w-4" />Todos los pedidos</button>
        )}
        <button type="button" className={BOTON} aria-label="Actualizar" onClick={() => void refetch()} disabled={isFetching} title={actualizado ? `Última actualización ${actualizado}` : "Actualizar"}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
        </button>
      </header>

      {isError && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">No se pudieron cargar los pedidos. {(error as Error)?.message}</p>}
      {accionRuta.error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">No se pudo crear la ruta. {mensajeError(accionRuta.error)}</p>}
      {feedback && (
        <p role="status" className="flex items-center gap-3 rounded-md bg-emerald-700 px-3 py-2 text-sm font-medium text-white">
          <span className="flex-1">{feedback}</span>
          <button type="button" className="underline" onClick={() => setFeedback("")}>Cerrar</button>
        </p>
      )}

      {!pedidoRuta && (
        <>
          <PedidosIdsKpis
            porEstado={porEstado}
            porRiesgo={porRiesgo}
            estado={estado}
            riesgo={riesgo}
            onEstado={valor => { setEstado(valor); resetPage(); }}
            onRiesgo={valor => { setRiesgo(valor); resetPage(); }}
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="relative min-w-0 flex-1 basis-60 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                className="h-10 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm"
                placeholder="Buscar pedido, cliente, orden o producto"
                aria-label="Buscar pedido, cliente o producto"
                value={busqueda}
                onChange={event => { setBusqueda(event.target.value); resetPage(); }}
              />
            </label>
            {periodo === "rango" && (["desde", "hasta"] as const).map(limite => (
              <input
                key={limite}
                type="date"
                aria-label={`Entrega ${limite}`}
                className="h-10 rounded-md border border-border bg-card px-2"
                value={rango[limite]}
                min={limite === "hasta" ? rango.desde || undefined : undefined}
                max={limite === "desde" ? rango.hasta || undefined : undefined}
                onChange={event => { setRango(actual => ({ ...actual, [limite]: event.target.value })); resetPage(); }}
              />
            ))}
            {(estado !== "todos" || riesgo) && (
              <button type="button" className={BOTON} onClick={() => { setEstado("todos"); setRiesgo(""); resetPage(); }}>Quitar filtros</button>
            )}
            <button type="button" className={`${BOTON} sm:ml-auto`} onClick={() => setAbiertos(todosAbiertos ? new Set() : new Set(pagina.map(p => p.id)))}>
              {todosAbiertos ? "Cerrar todos" : "Abrir todos"}
            </button>
            <select
              aria-label="Fecha de entrega"
              className="h-10 rounded-md border border-border bg-card px-2"
              value={periodo}
              onChange={event => { setPeriodo(event.target.value as PeriodoEntrega); resetPage(); }}
            >
              {(Object.keys(PERIODO_LABEL) as PeriodoEntrega[]).map(clave => <option key={clave} value={clave}>{clave === "todos" ? "Cualquier fecha de entrega" : PERIODO_LABEL[clave]}</option>)}
            </select>
          </div>
        </>
      )}

      {pagina.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-4 py-10 text-center text-muted-foreground">
          {cartera.length === 0 ? "Todavía no hay pedidos aquí. Aparecen cuando la ejecutiva aprueba su orden de trabajo y sus productos están homologados." : "Ningún pedido coincide."}
        </p>
      ) : (
        <PedidosIdsTabla
          pedidos={pagina}
          abiertos={abiertos}
          onAbrir={abrir}
          onAgregarId={pedido => setAgregarIdPara(pedido.id)}
          onPdf={(pedido, idId) => verPdf(pedido.id, idId)}
          canCrearRuta={canCrearRuta}
          creandoRuta={accionRuta.isPending}
          onCorte={setCortePara}
          onCrearRuta={id => {
            setFeedback("");
            accionRuta.mutate(() => ejecucionApi.crearRuta(id.id), {
              onSuccess: () => setFeedback(`Ruta de la orden ${id.numero} creada. Revisa las máquinas y apruébala en Ejecución.`),
            });
          }}
        />
      )}

      {!pedidoRuta && visibles.length > 0 && (
        <footer className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="mr-auto">
            {visibles.length} {visibles.length === 1 ? "pedido" : "pedidos"}{(porEstado.todos.kgParcial || porEstado.todos.importeParcial) && " · * Falta el peso o el importe de algún pedido"}
          </span>
          {pageCount > 1 && <>
            <button type="button" className={BOTON} disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Anterior</button>
            <span>{currentPage} de {pageCount}</span>
            <button type="button" className={BOTON} disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Siguiente</button>
          </>}
        </footer>
      )}

      <AgregarIdModal
        pedido={pedidoAgregarId}
        canCreate={canCreateId}
        onClose={() => setAgregarIdPara(null)}
        onCreated={mensaje => setFeedback(mensaje)}
      />
      {cortePara?.corte && (
        <CorteModal key={cortePara.id} producto={cortePara} corte={cortePara.corte} onClose={() => setCortePara(null)} onGuardado={setFeedback} />
      )}
      {vistaPdf && (
        <PdfPreviewModal pdf={vistaPdf.pdf} nombreArchivo={vistaPdf.nombre} descripcion="Avance registrado hasta ahora" onClose={() => setVistaPdf(null)} />
      )}
    </main>
  );
}
