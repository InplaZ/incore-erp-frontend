import { formatDate } from "@/features/comercial/utils/comercial.formatters";
import { plazoEntrega } from "@/features/comercial/utils/pedidos.model";
import { cantidadConUnidad, esPorKg, numero } from "@/features/comercial/utils/peso";
import { Fragment, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ChevronDown,
  ClipboardList,
  Eye,
  RefreshCw,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Pagination from "@/components/ui/Pagination";
import { LoadingState } from "@/components/ui/States";
import { useAuthStore } from "@/app/store/auth.store";
import type { PedidoHabilitadoConDetalles } from "@/features/produccion/ordenes-trabajo-api";
import { usePedidosHabilitadosParaOT } from "./ordenes-trabajo.hooks";
import OrdenTrabajoFormulario from "./OrdenTrabajoFormulario";
import { BotonHojaOT } from "./components/BotonHojaOT";
import RevisionComercialOT from "./components/RevisionComercialOT";
import { TrianguloAlerta } from "./pedidos-ids/RiskSignal";
import type {
  OrdenRevisionComercial,
  PedidoDetalleVista,
  SnapshotValor,
} from "@/features/comercial/comercial.types";

type PedidoProducto = {
  pedido: PedidoHabilitadoConDetalles;
  line: PedidoDetalleVista;
};

type PedidoAgrupado = {
  pedido: PedidoHabilitadoConDetalles;
  productos: PedidoDetalleVista[];
};

function productName(line: PedidoDetalleVista) {
  return (
    line.producto_version?.nombre ||
    line.especificacion_snapshot?.nombre ||
    line.especificacion_snapshot?.descripcion ||
    line.especificacion_producto_solicitado_version?.categoria ||
    `Producto del pedido · detalle #${line.id}`
  );
}

function productCode(line: PedidoDetalleVista) {
  return (
    line.producto_version?.codigo ||
    line.especificacion_snapshot?.codigo ||
    `Detalle #${line.id}`
  );
}

function readable(value: SnapshotValor | undefined) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "object") {
    return Array.isArray(value)
      ? value.join(", ")
      : Object.entries(value)
        .map(([key, item]) => `${key}: ${String(item)}`)
        .join(" · ");
  }
  return String(value);
}

/** "1.200 bolsas" en lugar de "1200 unidad". */
function cantidadProducto(line: PedidoDetalleVista, cantidad: string | number) {
  const unidad = (line.unidad_comercial ?? "").trim().toLowerCase();
  if (unidad && !["unidad", "unidades"].includes(unidad)) return cantidadConUnidad(cantidad, unidad);
  const nombre = /^bob/i.test(productName(line)) ? "rollo" : "bolsa";
  return `${numero(cantidad)} ${nombre}${Number(cantidad) === 1 ? "" : "s"}`;
}

/** Ej.: "PEBD · 45 micras · Monocapa · Sin impresión". */
function technicalSummary(line: PedidoDetalleVista) {
  const product = line.producto_version;
  const requested = line.especificacion_producto_solicitado_version;
  const snapshot = line.especificacion_snapshot?.version;
  const micraje = product?.micraje ?? requested?.micraje ?? snapshot?.micraje;
  const capas = readable(product?.capas ?? requested?.capas ?? snapshot?.capas);
  const impresion = product?.impresion ?? requested?.impresion ?? snapshot?.impresion;

  return [
    readable(product?.material ?? requested?.material ?? snapshot?.material),
    micraje ? `${numero(String(micraje))} micras` : "—",
    capas.charAt(0).toUpperCase() + capas.slice(1),
    typeof impresion === "boolean" ? (impresion ? "Con impresión" : "Sin impresión") : "—",
  ].filter((dato) => dato !== "—").join(" · ");
}

/** Lugar del producto en el pedido completo: no cambia al buscar ni cuando otro producto ya tiene su OT. */
function numeroEnPedido(pedido: PedidoHabilitadoConDetalles, line: PedidoDetalleVista) {
  return pedido.detalle.detalles.filter((item) => !item.es_historico).findIndex((item) => item.id === line.id) + 1;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

function groupByPedido(items: PedidoProducto[]): PedidoAgrupado[] {
  const groups = new Map<number, PedidoAgrupado>();

  items.forEach(({ pedido, line }) => {
    const pedidoId = pedido.pedido.id;
    const current = groups.get(pedidoId);

    if (current) {
      current.productos.push(line);
    } else {
      groups.set(pedidoId, { pedido, productos: [line] });
    }
  });

  return Array.from(groups.values());
}

/** Primero lo que se entrega antes; sin fecha, al final. */
function porEntrega(a: PedidoHabilitadoConDetalles, b: PedidoHabilitadoConDetalles) {
  const fecha = (item: PedidoHabilitadoConDetalles) => item.pedido.fecha_entrega_comprometida || "9999";
  return fecha(a).localeCompare(fecha(b)) || a.pedido.id - b.pedido.id;
}

function coincide({ pedido, line }: PedidoProducto, busqueda: string, ...otros: string[]) {
  const term = busqueda.trim().toLowerCase();
  return !term || [
    pedido.pedido.numero, pedido.pedido.cliente_nombre, pedido.pedido.cliente_alias,
    productName(line), productCode(line), ...otros,
  ].some((value) => String(value ?? "").toLowerCase().includes(term));
}

const PEDIDOS_POR_PAGINA = 10;
const OT_POR_PAGINA = 15;

export default function OrdenesTrabajoPage() {
  const roles = useAuthStore((state) => state.roles);
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const canManage = roles.some((role) => role.name === "Jefe de Producción");
  const canConsult = hasPermission("approve_pedido_comercial");
  const [searchParams] = useSearchParams();
  const ordenDestacada = Number(searchParams.get("orden")) || null;
  const {
    data: orders = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = usePedidosHabilitadosParaOT();
  const [search, setSearch] = useState("");
  const [pagina, setPagina] = useState(1);
  const [pestana, setPestana] = useState<"pendientes" | "generadas">(ordenDestacada ? "generadas" : "pendientes");
  // Al llegar desde un aviso se abre la lista donde está esa orden.
  const [ordenDelAviso, setOrdenDelAviso] = useState(ordenDestacada);
  if (ordenDelAviso !== ordenDestacada) {
    setOrdenDelAviso(ordenDestacada);
    if (ordenDestacada) setPestana("generadas");
  }
  const [selected, setSelected] = useState<PedidoProducto | null>(null);
  const [selectedMode, setSelectedMode] = useState<"revision" | "edicion">("revision");
  const pending = useMemo(
    () =>
      orders.flatMap((item) =>
        item.detalle.detalles
          .filter((line) => !line.es_historico && line.cantidad_sin_orden > 0)
          .map((line) => ({ pedido: item, line })),
      ),
    [orders],
  );

  const completed = useMemo(
    () =>
      orders.flatMap((item) =>
        item.detalle.detalles
          .filter((line) => !line.es_historico && line.produccion_asociada)
          .map((line) => ({ pedido: item, line })),
      ),
    [orders],
  );

  const pendingGroups = useMemo(
    () => groupByPedido(pending).sort((a, b) => porEntrega(a.pedido, b.pedido)),
    [pending],
  );
  const filteredPendingGroups = useMemo(
    () => groupByPedido(pending.filter((item) => coincide(item, search)))
      .sort((a, b) => porEntrega(a.pedido, b.pedido)),
    [pending, search],
  );
  const paginas = Math.max(1, Math.ceil(filteredPendingGroups.length / PEDIDOS_POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas);
  const visibles = filteredPendingGroups.slice((paginaActual - 1) * PEDIDOS_POR_PAGINA, paginaActual * PEDIDOS_POR_PAGINA);

  const generadas = useMemo(() => filasGeneradas(completed), [completed]);
  const verPendientes = canManage && pestana === "pendientes";

  const closePreview = () => {
    setSelected(null);
    // Pudo generar una OT: lo que falta de cada producto cambia.
    void refetch();
  };

  const openPreview = (
    pedido: PedidoHabilitadoConDetalles,
    line: PedidoDetalleVista,
    mode: "revision" | "edicion" = "revision",
  ) => {
    setSelectedMode(mode);
    setSelected({ pedido, line });
  };

  if (!canManage && !canConsult) {
    return (
      <main className="mx-auto w-full max-w-4xl p-6">
        <Card className="p-8 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-amber-600" />
          <h1 className="mt-3 text-xl font-semibold">Acceso restringido</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Esta pantalla está destinada al Jefe de Producción.
          </p>
        </Card>
      </main>
    );
  }

  if (isLoading) {
    return <LoadingState message="Cargando pedidos habilitados para producción…" />;
  }

  return (
    <main className="mx-auto w-full max-w-[1500px] space-y-5 text-foreground">
      <PageHeader
        title="Órdenes de trabajo"
        subtitle={
          canManage
            ? "Revisa y ajusta los parámetros técnicos de cada producto antes de generar su PDF de fabricación."
            : "Consulta las órdenes de trabajo. La ejecutiva del cliente las aprueba en Pedidos comerciales."
        }
        breadcrumb={[
          { label: "Producción" },
          { label: "Órdenes de trabajo" },
        ]}
        actions={
          <Button
            variant="outline"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
            Actualizar
          </Button>
        }
      />

      {isError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          No se pudieron cargar los pedidos habilitados. {errorText(error)}
        </div>
      )}

      {canManage && (
        <div className="flex gap-2 overflow-x-auto border-b border-border pb-2" role="tablist" aria-label="Órdenes de trabajo">
          {([["pendientes", "Pendientes de OT", pendingGroups.length], ["generadas", "OT generadas", generadas.length]] as const).map(([valor, nombre, cantidad]) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={pestana === valor}
              onClick={() => setPestana(valor)}
              className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition ${pestana === valor ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
            >
              {nombre} ({cantidad})
            </button>
          ))}
        </div>
      )}

      {verPendientes && <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Pedidos con productos pendientes</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Primero lo que se entrega antes. Cada producto tiene su propia OT.
            </p>
          </div>
          <label className="flex h-10 items-center gap-2 rounded-md border border-border px-3 sm:w-80">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPagina(1); }}
              placeholder="Buscar pedido, cliente o producto"
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
        </div>

        {filteredPendingGroups.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList className="mx-auto h-8 w-8 text-muted-foreground" />
            <h3 className="mt-3 font-semibold">{search.trim() ? "Ningún pedido coincide con la búsqueda" : "No hay productos pendientes"}</h3>
            {!search.trim() && <p className="mt-1 text-sm text-muted-foreground">
              Los productos de pedidos confirmados aparecerán aquí hasta que toda
              su cantidad tenga una OT.
            </p>}
          </div>
        ) : (
          <div className="space-y-5 p-3 sm:p-4">
            {visibles.map(({ pedido, productos }) => (
              <section
                key={pedido.pedido.id}
                aria-label={`Pedido ${pedido.pedido.numero}`}
                className="overflow-hidden rounded-xl border-2 border-primary/30 bg-muted/40"
              >
                <header className="border-b-2 border-primary/30 bg-card">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-primary/[0.08] px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold tracking-tight text-primary">
                          {pedido.pedido.numero}
                        </h3>
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          {productos.length}{" "}
                          {productos.length === 1
                            ? "producto pendiente de OT"
                            : "productos pendientes de OT"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-foreground">
                        {pedido.pedido.cliente_nombre ||
                          pedido.pedido.cliente_alias ||
                          "Cliente no disponible"}
                      </p>
                    </div>
                    <EntregaPedido pedido={pedido.pedido} />
                  </div>
                </header>

                <ol className="space-y-2.5 p-3">
                  {productos.map((line) => (
                    <li
                      key={line.id}
                      className="flex flex-col gap-3 rounded-lg border border-slate-300 bg-card px-4 py-3 dark:border-slate-600 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          aria-label={`Producto ${numeroEnPedido(pedido, line)}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                        >
                          {numeroEnPedido(pedido, line)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h4 className="text-sm font-semibold">
                              {productName(line)}
                            </h4>
                            {!productCode(line).startsWith("Detalle") && (
                              <span className="text-xs text-muted-foreground">
                                {productCode(line)}
                              </span>
                            )}
                            {/* Sin ninguna OT ya lo dice el encabezado: aquí solo lo que falta de una parte. */}
                            {line.produccion_asociada && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                Falta OT para {cantidadProducto(line, line.cantidad_sin_orden)}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm">
                            <strong className="font-semibold">{cantidadProducto(line, line.cantidad)}</strong>
                            {!esPorKg(line.unidad_comercial) && line.peso_kg
                              ? <span className="text-muted-foreground"> · {numero(line.peso_kg)} kg</span>
                              : null}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {technicalSummary(line)}
                          </p>
                        </div>
                      </div>

                      <Button
                        onClick={() => void openPreview(pedido, line)}
                        className="w-full shrink-0 sm:w-auto"
                      >
                        <Eye className="h-4 w-4" />
                        Revisar datos técnicos
                      </Button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            <Paginas pagina={paginaActual} porPagina={PEDIDOS_POR_PAGINA} total={filteredPendingGroups.length} nombre="pedidos" onChange={setPagina} />
          </div>
        )}
      </Card>}

      {!verPendientes && (
        <TablaGeneradas
          filas={generadas}
          ordenDestacada={ordenDestacada}
          onEditar={canManage ? (pedido, line, ordenId) => openPreview(pedido, { ...line, orden_produccion_id: ordenId }, "edicion") : undefined}
        />
      )}

      {selected && (
        <OrdenTrabajoFormulario
          pedido={selected.pedido}
          line={selected.line}
          onClose={closePreview}
          modo={selectedMode}
          ordenProduccionId={
            selectedMode === "edicion" || "revision"
              ? selected.line.orden_produccion_id ?? undefined
              : undefined
          }
        />
      )}
    </main>
  );
}

type FilaGenerada = PedidoProducto & {
  /** Null en órdenes antiguas, que no tienen registro de revisión. */
  orden: OrdenRevisionComercial | null;
  clave: string;
  numero: string;
};

const ESTADOS_OT = {
  rechazada: { nombre: "Rechazada", plural: "Rechazadas", color: "bg-red-100 text-red-800" },
  pendiente: { nombre: "Por aprobar", plural: "Por aprobar", color: "bg-amber-100 text-amber-800" },
  aceptada: { nombre: "Aprobada", plural: "Aprobadas", color: "bg-emerald-100 text-emerald-800" },
} as const;
type EstadoOT = keyof typeof ESTADOS_OT;
const ORDEN_ESTADOS: Array<EstadoOT | undefined> = ["rechazada", "pendiente", "aceptada", undefined];

/** Una fila por OT: las rechazadas primero, porque esperan una corrección. */
function filasGeneradas(items: PedidoProducto[]): FilaGenerada[] {
  return items
    .flatMap(({ pedido, line }): FilaGenerada[] => {
      const ordenes = line.ordenes_revision ?? [];
      if (ordenes.length === 0) {
        return [{ pedido, line, orden: null, clave: `detalle-${line.id}`, numero: line.orden_produccion_numero || "OT generada" }];
      }
      return ordenes.map((orden) => ({ pedido, line, orden, clave: `ot-${orden.id}`, numero: orden.numero }));
    })
    .sort((a, b) =>
      ORDEN_ESTADOS.indexOf(a.orden?.estado) - ORDEN_ESTADOS.indexOf(b.orden?.estado)
      || (a.orden?.estado === "aceptada" ? (b.orden?.id ?? 0) - a.orden.id : porEntrega(a.pedido, b.pedido)));
}

const botonFila = "inline-flex h-8 items-center whitespace-nowrap rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-secondary disabled:opacity-50";

function TablaGeneradas({
  filas,
  ordenDestacada,
  onEditar,
}: {
  filas: FilaGenerada[];
  ordenDestacada: number | null;
  onEditar?: (pedido: PedidoHabilitadoConDetalles, line: PedidoDetalleVista, ordenId: number) => void;
}) {
  const [estado, setEstado] = useState<EstadoOT | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [abierta, setAbierta] = useState<{ clave: string; reenviando: boolean } | null>(null);

  const posicionDestacada = ordenDestacada ? filas.findIndex((fila) => fila.orden?.id === ordenDestacada) : -1;
  const [avisoVisto, setAvisoVisto] = useState<number | null>(null);
  // Solo al llegar desde el aviso: después el usuario puede moverse con libertad.
  if (posicionDestacada >= 0 && avisoVisto !== ordenDestacada) {
    setAvisoVisto(ordenDestacada);
    setEstado(null);
    setBusqueda("");
    setPagina(Math.floor(posicionDestacada / OT_POR_PAGINA) + 1);
    setAbierta({ clave: `ot-${ordenDestacada}`, reenviando: false });
  }

  const encontradas = filas.filter((fila) => coincide(fila, busqueda, fila.numero));
  const filtradas = estado ? encontradas.filter((fila) => fila.orden?.estado === estado) : encontradas;
  const paginas = Math.max(1, Math.ceil(filtradas.length / OT_POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas);
  const visibles = filtradas.slice((paginaActual - 1) * OT_POR_PAGINA, paginaActual * OT_POR_PAGINA);
  const celda = "px-3 py-3 align-top max-xl:p-0";

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
          {([null, "rechazada", "pendiente", "aceptada"] as const).map((valor) => (
            <button
              key={valor ?? "todas"}
              type="button"
              aria-pressed={estado === valor}
              onClick={() => { setEstado(valor); setPagina(1); }}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${estado === valor ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-secondary"}`}
            >
              {valor ? ESTADOS_OT[valor].plural : "Todas"} ({valor ? encontradas.filter((fila) => fila.orden?.estado === valor).length : encontradas.length})
            </button>
          ))}
        </div>
        <label className="flex h-10 items-center gap-2 rounded-md border border-border px-3 lg:w-80">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={busqueda}
            onChange={(event) => { setBusqueda(event.target.value); setPagina(1); }}
            placeholder="Buscar OT, pedido, cliente o producto"
            aria-label="Buscar OT"
            className="w-full bg-transparent text-sm outline-none"
          />
        </label>
      </div>

      {filtradas.length === 0 ? (
        <p className="p-10 text-center text-sm text-muted-foreground">
          {filas.length === 0 ? "Todavía no hay órdenes de trabajo generadas." : "Ninguna orden coincide con lo que buscas."}
        </p>
      ) : (
        <>
          <table className="w-full text-left text-sm max-xl:block">
            <thead className="bg-muted/50 text-xs text-muted-foreground max-xl:sr-only">
              <tr>
                {["OT", "Pedido y cliente", "Producto", "Cantidad", "Entrega", "Estado"].map((titulo) => (
                  <th key={titulo} scope="col" className="px-3 py-2.5 font-medium">{titulo}</th>
                ))}
                <th scope="col" className="px-3 py-2.5"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="max-xl:block">
              {visibles.map(({ pedido, line, orden, clave, numero: numeroOT }) => {
                const estaAbierta = abierta?.clave === clave;
                const destacada = Boolean(orden) && orden?.id === ordenDestacada;
                const alternar = () => setAbierta(estaAbierta ? null : { clave, reenviando: false });
                return (
                  <Fragment key={clave}>
                    <tr
                      ref={(node) => {
                        if (destacada && node && !node.dataset.visto) {
                          node.dataset.visto = "1";
                          node.scrollIntoView?.({ block: "center" });
                        }
                      }}
                      onClick={orden ? alternar : undefined}
                      className={`border-t border-border max-xl:grid max-xl:grid-cols-2 max-xl:gap-x-4 max-xl:gap-y-2 max-xl:p-4 ${orden ? "cursor-pointer hover:bg-muted/40" : ""} ${destacada || estaAbierta ? "bg-primary/5" : ""}`}
                    >
                      <td className={`${celda} whitespace-nowrap font-semibold`}>
                        {orden ? (
                          <button
                            type="button"
                            aria-expanded={estaAbierta}
                            title={estaAbierta ? "Ocultar datos" : "Ver datos"}
                            onClick={(event) => { event.stopPropagation(); alternar(); }}
                            className="flex items-center gap-1.5"
                          >
                            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${estaAbierta ? "" : "-rotate-90"}`} aria-hidden="true" />
                            {numeroOT}
                          </button>
                        ) : <span className="pl-[22px]">{numeroOT}</span>}
                      </td>
                      <td className={`${celda} xl:max-w-[15rem]`}>
                        <span className="block font-medium">{pedido.pedido.numero}</span>
                        <span className="line-clamp-2 text-xs text-muted-foreground" title={pedido.pedido.cliente_nombre}>
                          {pedido.pedido.cliente_nombre || pedido.pedido.cliente_alias || "Cliente no disponible"}
                        </span>
                      </td>
                      <td className={`${celda} max-xl:col-span-2 xl:max-w-[18rem]`}>
                        <span className="block font-medium">{productName(line)}</span>
                        {!productCode(line).startsWith("Detalle") && <span className="text-xs text-muted-foreground">{productCode(line)}</span>}
                        {orden?.estado === "rechazada" && orden.observaciones && (
                          <span className="mt-1 block text-xs font-medium text-red-700 dark:text-red-300">Motivo: {orden.observaciones}</span>
                        )}
                      </td>
                      <td className={`${celda} whitespace-nowrap tabular-nums`}>{cantidadProducto(line, orden?.cantidad ?? line.cantidad)}</td>
                      <td className={`${celda} whitespace-nowrap`}><EntregaPedido pedido={pedido.pedido} enTabla /></td>
                      <td className={celda}>
                        <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${orden ? ESTADOS_OT[orden.estado].color : "bg-secondary text-secondary-foreground"}`}>
                          {orden ? ESTADOS_OT[orden.estado].nombre : "Generada"}
                        </span>
                      </td>
                      <td className={`${celda} cursor-default max-xl:col-span-2`} onClick={(event) => event.stopPropagation()}>
                        {orden && (
                          <div className="flex flex-wrap gap-1.5 xl:justify-end">
                            <BotonHojaOT ordenId={orden.id} numero={orden.numero} texto="Ver PDF" className={botonFila} />
                            {onEditar && orden.editable && (
                              <button type="button" className={botonFila} onClick={() => onEditar(pedido, line, orden.id)}>
                                {orden.estado === "pendiente" ? "Editar parámetros" : "Corregir error"}
                              </button>
                            )}
                            {onEditar && orden.estado === "rechazada" && (
                              <button type="button" className={botonFila} onClick={() => setAbierta({ clave, reenviando: true })}>
                                Reenviar sin cambios
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                    {estaAbierta && orden && (
                      <tr className="bg-primary/5 max-xl:block">
                        <td colSpan={7} className="px-4 pb-4 xl:pl-10 max-xl:block">
                          <div className="rounded-lg border border-border bg-card p-4">
                            <RevisionComercialOT
                              key={`${orden.id}-${abierta.reenviando}`}
                              line={{ ...line, ordenes_revision: [orden] }}
                              canReview={false}
                              ordenDestacada={null}
                              enTabla={{ reenviando: abierta.reenviando }}
                            />
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          <div className="border-t border-border p-4">
            <Paginas pagina={paginaActual} porPagina={OT_POR_PAGINA} total={filtradas.length} nombre="órdenes" onChange={setPagina} />
          </div>
        </>
      )}
    </Card>
  );
}

function Paginas({ pagina, porPagina, total, nombre, onChange }: { pagina: number; porPagina: number; total: number; nombre: string; onChange: (pagina: number) => void }) {
  const paginas = Math.ceil(total / porPagina);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground" aria-live="polite">
        {(pagina - 1) * porPagina + 1} a {Math.min(pagina * porPagina, total)} de {total} {nombre}
      </span>
      {paginas > 1 && <Pagination page={pagina} totalPages={paginas} onPageChange={onChange} showFirstLast={false} className="!w-auto" />}
    </div>
  );
}

function EntregaPedido({ pedido, enTabla = false }: { pedido: PedidoHabilitadoConDetalles["pedido"]; enTabla?: boolean }) {
  const plazo = plazoEntrega(pedido);
  return (
    <div className={`text-xs ${enTabla ? "" : "sm:text-right"}`}>
      <p className={`flex items-center gap-1.5 ${enTabla ? "" : "sm:justify-end"}`}>
        {!enTabla && <span className="text-muted-foreground">Entrega</span>}
        <span className={`text-sm text-foreground ${enTabla ? "" : "font-semibold"}`}>{formatDate(pedido.fecha_entrega_comprometida)}</span>
        {plazo?.alerta && (
          <span role="img" aria-label={plazo.alerta.nombre} title={plazo.alerta.nombre}>
            <TrianguloAlerta className={`h-4 w-4 ${plazo.alerta.icono}`} />
          </span>
        )}
      </p>
      {plazo && <p className={`mt-0.5 ${plazo.alerta?.tono ?? "text-muted-foreground"}`}>{plazo.texto}</p>}
    </div>
  );
}
