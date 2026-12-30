import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BadgeCheck, ChevronLeft, ChevronRight, CircleDollarSign, Eye, LoaderCircle, PackageCheck, RotateCcw, Search, Wallet, type LucideIcon } from "lucide-react";

import { Card } from "@/components/ui";
import Seccion from "@/components/ui/Seccion";
import Toast from "@/components/ui/Toast";
import type { ApiQueryParams } from "@/api/api.types";
import { useConfirmarPedido, usePedidoConDetalles, usePedidos, useResumenPedidos } from "../comercial.hooks";
import type { EstadoPedido, OrdenesPedido, Pedido, PedidoConDetalles, PedidoResumen, SnapshotValor } from "../comercial.types";
import { getPedidoEstadoLabel } from "../utils/comercial.formatters";
import { TrianguloAlerta } from "../../produccion/pedidos-ids/RiskSignal";
import { cantidadConUnidad, esPorKg, kilosDeLinea, numero, nombreUnidades, unidadesASalir } from "../utils/peso";
import { pendientesPedido, plazoEntrega } from "../utils/pedidos.model";
import RevisionComercialOT from "@/features/produccion/components/RevisionComercialOT";
import RegistrarReclamoBoton from "@/features/reclamos/components/RegistrarReclamoBoton";
import { useAuthStore } from "@/app/store/auth.store";

const PAGE_SIZE = 10;
const TITULO_CONFIRMACION = {
  success: "Pedido confirmado",
  warning: "Pedido confirmado, pero sin aviso a Producción",
  error: "No se pudo confirmar el pedido",
};
const EMPTY_FILTERS = { search: "", estado: "activos", desde: "", hasta: "" };
type PedidoFilters = typeof EMPTY_FILTERS;
type EstadoFiltro = "" | "activos" | "confirmados" | EstadoPedido;

const ESTADOS_PEDIDO: Array<[EstadoFiltro, string]> = [
  ["activos", "Sin finalizar"],
  ["", "Todos los estados"],
  ["borrador", getPedidoEstadoLabel("borrador")],
  ["confirmado", getPedidoEstadoLabel("confirmado")],
  ["pendiente_homologacion", getPedidoEstadoLabel("pendiente_homologacion")],
  ["habilitado_produccion", getPedidoEstadoLabel("habilitado_produccion")],
  ["en_produccion", getPedidoEstadoLabel("en_produccion")],
  ["finalizado", getPedidoEstadoLabel("finalizado")],
  ["cancelado", getPedidoEstadoLabel("cancelado")],
  ["confirmados", "Confirmados y posteriores"],
];

function money(value: string | number | undefined, currency: "BOB" | "USD") {
  const amount = Number(value ?? 0).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency === "BOB" ? "Bs" : "USD"} ${amount}`;
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  // Una fecha sin hora se lee como UTC y en Bolivia mostraría el día anterior.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("es-BO", { day: "2-digit", month: "short", year: "numeric" });
}

function displayMoneyByCurrency(summary?: PedidoResumen, key: "valor_comprometido" | "anticipos_recibidos" | "saldo_por_cobrar" = "valor_comprometido") {
  const currencies = (["BOB", "USD"] as const).filter(currency => summary?.por_moneda?.[currency]);
  if (!currencies.length) return <span>{money(0, "BOB")}</span>;
  return currencies.map(currency => <span key={currency} className="block">{money(summary?.por_moneda?.[currency]?.[key], currency)}</span>);
}

export default function PedidoPage() {
  const [searchParams] = useSearchParams();
  const requestedPedidoId = Number(searchParams.get("pedido"));
  const [filters, setFilters] = useState<PedidoFilters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<PedidoFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [abierto, setAbierto] = useState<{ id: number; completo: boolean } | null>(null);
  const [approvalPedidoId, setApprovalPedidoId] = useState<number | null>(null);
  const [approvalPedido, setApprovalPedido] = useState<Pedido | null>(null);
  const currentUser = useAuthStore(state => state.user);
  const [confirmationFeedback, setConfirmationFeedback] = useState<{ kind: "success" | "warning" | "error"; message: string } | null>(null);
  // /usuarios/me/ serializa el codename Django sin el prefijo de aplicación.
  const canApproveCommercially = useAuthStore(state => state.hasPermission("approve_pedido_comercial"));
  const confirmOrder = useConfirmarPedido();

  useEffect(() => {
    if (requestedPedidoId > 0) setAbierto({ id: requestedPedidoId, completo: false });
  }, [requestedPedidoId]);

  const filterError = filters.desde && filters.hasta && filters.desde > filters.hasta
    ? "La fecha inicial debe ser anterior o igual a la fecha final."
    : "";
  // Busca al hacer una pausa, no en cada letra; con las fechas invertidas conserva lo anterior.
  useEffect(() => {
    if (filterError) return;
    const espera = window.setTimeout(() => {
      if (JSON.stringify(filters) === JSON.stringify(appliedFilters)) return;
      setAppliedFilters(filters);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(espera);
  }, [filters, filterError, appliedFilters]);
  const conFiltros = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const activeParams = useMemo(() => {
    const params: ApiQueryParams = {};
    for (const [key, value] of Object.entries(appliedFilters)) {
      if (value.trim() !== "") params[key] = value.trim();
    }
    return params;
  }, [appliedFilters]);
  const listParams = useMemo(() => ({ ...activeParams, page, page_size: PAGE_SIZE }), [activeParams, page]);
  const { data, isLoading, isError, error, isPlaceholderData: buscando } = usePedidos(listParams, { conservar: true });
  const { data: summary, isLoading: isSummaryLoading, isError: isSummaryError } = useResumenPedidos(activeParams);
  const orders = data?.results ?? [];
  const pageCount = Math.max(1, Math.ceil((data?.count ?? 0) / PAGE_SIZE));

  useEffect(() => {
    if (!confirmationFeedback) return;
    const timeout = window.setTimeout(() => setConfirmationFeedback(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [confirmationFeedback]);

  const handleConfirmOrder = async (pedido: Pedido, observaciones: string) => {
    try {
      const result = await confirmOrder.mutateAsync({
        pedidoId: pedido.id,
        observaciones,
        confirmacionAceptada: true,
      });
      setApprovalPedidoId(null);
      setApprovalPedido(null);
      const avisoAsignacion = result.cliente_asignado ? " Este cliente quedó asignado a ti." : "";

      setConfirmationFeedback(
        result.notificacion_jefe_produccion_enviada
          ? {
            kind: "success",
            message: `${pedido.numero} fue confirmado comercialmente y se notificó al Jefe de Producción para que genere las órdenes de trabajo.${avisoAsignacion}`,
          }
          : {
            kind: "warning",
            message: `${pedido.numero} fue confirmado, pero no se notificó al Jefe de Producción porque no hay usuarios activos con ese rol.${avisoAsignacion}`,
          }
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo confirmar el pedido. Verifica los datos e inténtalo nuevamente.";
      setConfirmationFeedback({ kind: "error", message });
    }
  };

  return <main className="mx-auto w-full max-w-[1500px] space-y-5 text-foreground">
    <header>
      <p className="text-xs font-medium uppercase tracking-wider text-primary">Comercial</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Pedidos comerciales</h1>
      <p className="mt-1 text-sm text-muted-foreground">Confirma los pedidos que aceptó el cliente y aprueba sus órdenes de trabajo para que pasen a producción.</p>
    </header>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen financiero de pedidos">
      <SummaryCard icon={CircleDollarSign} title="Valor comprometido" loading={isSummaryLoading}>{displayMoneyByCurrency(summary, "valor_comprometido")}</SummaryCard>
      <SummaryCard icon={Wallet} title="Anticipos registrados" loading={isSummaryLoading}>{displayMoneyByCurrency(summary, "anticipos_recibidos")}</SummaryCard>
      <SummaryCard icon={BadgeCheck} title="Saldo por cobrar" loading={isSummaryLoading}>{displayMoneyByCurrency(summary, "saldo_por_cobrar")}</SummaryCard>
      <SummaryCard icon={PackageCheck} title="Pedidos registrados" loading={isSummaryLoading}>{summary?.pedidos_registrados ?? 0}</SummaryCard>
    </section>

    {isSummaryError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">No se pudo cargar el resumen financiero.</p>}
    {confirmationFeedback && <Toast open type={confirmationFeedback.kind} title={TITULO_CONFIRMACION[confirmationFeedback.kind]} description={confirmationFeedback.message} onClose={() => setConfirmationFeedback(null)} />}

    <Card className="overflow-hidden">
      <div role="search" aria-label="Filtrar pedidos" className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_minmax(190px,1fr)_minmax(145px,1fr)_minmax(145px,1fr)_auto] xl:items-end">
        <label className="space-y-1 text-xs font-medium text-muted-foreground">
          Buscar pedido o cliente
          <span className="flex h-10 items-center gap-2 rounded-md border border-border bg-background px-3">
            <Search className="h-4 w-4" />
            <input type="search" autoComplete="off" value={filters.search} onChange={event => setFilters(current => ({ ...current, search: event.target.value }))} placeholder="N.º pedido, nombre o alias" className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
          </span>
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Estado<select value={filters.estado} onChange={event => setFilters(current => ({ ...current, estado: event.target.value }))} className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground">{ESTADOS_PEDIDO.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Desde · fecha de pedido<input type="date" value={filters.desde} onChange={event => setFilters(current => ({ ...current, desde: event.target.value }))} className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground" /></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Hasta · fecha de pedido<input type="date" value={filters.hasta} onChange={event => setFilters(current => ({ ...current, hasta: event.target.value }))} className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground" /></label>
        <button type="button" disabled={!conFiltros} onClick={() => setFilters(EMPTY_FILTERS)} className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm font-medium text-foreground hover:bg-muted disabled:cursor-default disabled:opacity-40"><RotateCcw className="h-4 w-4" />Limpiar</button>
        {filterError && <p role="alert" className="text-sm text-destructive xl:col-span-5">{filterError}</p>}
      </div>

      <div className={`overflow-x-auto transition-opacity ${buscando ? "opacity-60" : ""}`} aria-busy={buscando}>
        <table className="w-full text-left text-sm max-[1240px]:block">
          <thead className="bg-muted/50 text-xs text-muted-foreground max-[1240px]:hidden">
            <tr>{["Pedido", "Oferta", "Cliente", "Estado y qué falta", "Entrega", "Importe", ""].map((label, index) => <th key={index} className="px-3 py-3 font-medium first:pl-4">{label || <span className="sr-only">Acciones</span>}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border max-[1240px]:block">
            {isLoading ? <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">Cargando pedidos…</td></tr>
              : isError ? <tr><td colSpan={7} role="alert" className="px-4 py-12 text-center text-destructive">No se pudieron cargar los pedidos. {(error as Error)?.message}</td></tr>
                : orders.length === 0 ? <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                  No hay pedidos comerciales para estos filtros.
                  {appliedFilters.search && appliedFilters.estado && <button type="button" onClick={() => setFilters(current => ({ ...current, estado: "" }))} className="mx-auto mt-2 block font-medium text-primary hover:underline">Buscar en todos los estados</button>}
                </td></tr>
                  : orders.map(order => <PedidoRow key={order.id} pedido={order} canApprove={canApproveCommercially} isConfirming={confirmOrder.isPending} onConfirm={() => { setApprovalPedido(order); setApprovalPedidoId(order.id); }} onDetail={() => setAbierto({ id: order.id, completo: true })} onRevisar={() => setAbierto({ id: order.id, completo: false })} />)}
          </tbody>
        </table>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span aria-live="polite">{data?.count ?? 0} {data?.count === 1 ? "pedido" : "pedidos"} · Página {Math.min(page, pageCount)} de {pageCount}</span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1 || isLoading} onClick={() => setPage(value => Math.max(1, value - 1))} className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 disabled:opacity-40"><ChevronLeft className="h-4 w-4" />Anterior</button>
          <button type="button" disabled={page >= pageCount || isLoading} onClick={() => setPage(value => Math.min(pageCount, value + 1))} className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 disabled:opacity-40">Siguiente<ChevronRight className="h-4 w-4" /></button>
        </div>
      </footer>
    </Card>

    {abierto && <PedidoModal key={`${abierto.id}-${abierto.completo}`} pedidoId={abierto.id} completo={abierto.completo} onClose={() => setAbierto(null)} />}
    {approvalPedidoId !== null && approvalPedido && <ConfirmarPedidoModal
      pedidoId={approvalPedidoId}
      pedido={approvalPedido}
      usuarioNombre={[currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(" ") || currentUser?.username || "Usuario autenticado"}
      isSubmitting={confirmOrder.isPending}
      onClose={() => { if (!confirmOrder.isPending) { setApprovalPedidoId(null); setApprovalPedido(null); } }}
      onConfirm={observaciones => void handleConfirmOrder(approvalPedido, observaciones)}
    />}
  </main>;
}

function SummaryCard({ icon: Icon, title, children, loading }: { icon: LucideIcon; title: string; children: ReactNode; loading: boolean }) {
  return <Card className="p-4">
    <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-muted-foreground">{title}</p><span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-4 w-4" /></span></div>
    <div className="mt-2 min-h-7 text-lg font-semibold">{loading ? <span className="text-sm text-muted-foreground">Cargando…</span> : children}</div>
  </Card>;
}

function PedidoRow({ pedido, canApprove, isConfirming, onConfirm, onDetail, onRevisar }: { pedido: Pedido; canApprove: boolean; isConfirming: boolean; onConfirm: () => void; onDetail: () => void; onRevisar: () => void }) {
  const saldo = Math.max(0, Number(pedido.subtotal) - Number(pedido.anticipo_recibido));
  const conAnticipo = Number(pedido.anticipo_recibido) > 0;
  const plazo = plazoEntrega(pedido);
  const gestiona = canApprove && pedido.puede_gestionar;
  const revisarOT = gestiona && (pedido.ordenes?.por_aprobar ?? 0) > 0;
  const celda = "px-3 py-3 min-[1240px]:first:pl-4 min-[1240px]:last:pr-4 align-middle max-[1240px]:p-0";
  const detalle = "mt-0.5 block text-xs text-muted-foreground";
  return <tr
    // Toda la fila abre el pedido; los botones hacen lo suyo.
    onClick={event => { if (!(event.target as HTMLElement).closest("button")) onDetail(); }}
    className="cursor-pointer hover:bg-muted/30 max-[1240px]:grid max-[1240px]:grid-cols-2 max-[1240px]:sm:grid-cols-4 max-[1240px]:gap-x-4 max-[1240px]:gap-y-3 max-[1240px]:p-4"
  >
    <td className={`${celda} whitespace-nowrap`}>
      <button type="button" onClick={onDetail} className="font-semibold text-primary hover:underline">{pedido.numero}</button>
      <span className={detalle}>{formatDate(pedido.fecha_pedido)}</span>
    </td>
    <td className={`${celda} whitespace-nowrap`}>
      {pedido.cotizacion_numero}
      <span className={detalle}>Versión {pedido.version_numero}</span>
    </td>
    <td className={`${celda} max-[1240px]:col-span-2`}>
      <span title={pedido.cliente_nombre} className="line-clamp-2 font-medium text-foreground">{pedido.cliente_nombre}</span>
      <span className={detalle}>{[pedido.cliente_alias !== pedido.cliente_nombre && pedido.cliente_alias, `${pedido.productos_count} ${pedido.productos_count === 1 ? "producto" : "productos"}`].filter(Boolean).join(" · ")}</span>
    </td>
    <td className={`${celda} max-sm:col-span-2`}>
      <PedidoStatus status={pedido.estado} />
      <Pendientes estado={pedido.estado} ordenes={pedido.ordenes} />
      {pedido.estado === "borrador" && pedido.estado_revision_tecnica && <span className="mt-1 block text-xs text-muted-foreground">Revisión técnica {{ pendiente: "pendiente en Producción", observada: "observada por Producción", aprobada: "aprobada" }[pedido.estado_revision_tecnica]}</span>}
    </td>
    <td className={`${celda} whitespace-nowrap`}>
      <span className="flex items-center gap-1.5">
        {formatDate(pedido.fecha_entrega_comprometida)}
        {plazo?.alerta && <span role="img" aria-label={plazo.alerta.nombre} title={plazo.alerta.nombre} className="shrink-0"><TrianguloAlerta className={`h-4 w-4 ${plazo.alerta.icono}`} /></span>}
      </span>
      {plazo && <span className={`mt-0.5 block text-xs ${plazo.alerta?.tono ?? "text-muted-foreground"}`}>{plazo.texto}</span>}
    </td>
    <td className={`${celda} whitespace-nowrap`}>
      <span className="block font-semibold tabular-nums text-foreground">{money(pedido.subtotal, pedido.moneda)}</span>
      <span className={detalle} title={conAnticipo ? `Anticipo ${money(pedido.anticipo_recibido, pedido.moneda)}` : undefined}>
        {!conAnticipo ? "Sin anticipo" : saldo > 0 ? `Saldo ${money(saldo, pedido.moneda)}` : "Pagado"}
      </span>
    </td>
    <td className={`${celda} max-[1240px]:self-center max-sm:col-span-2`}><div className="flex justify-end">
      {revisarOT
        ? <button type="button" onClick={onRevisar} className="whitespace-nowrap rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90">Revisar OT</button>
        : gestiona && pedido.estado === "borrador"
          ? <button
            type="button"
            onClick={onConfirm}
            disabled={isConfirming || !pedido.puede_confirmar_comercialmente}
            title={!pedido.puede_confirmar_comercialmente ? "Los productos deben estar homologados o contar con aprobación técnica." : "Confirmar comercialmente"}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isConfirming && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            Confirmar
          </button>
          : <button type="button" onClick={onDetail} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-medium hover:bg-muted"><Eye className="h-3.5 w-3.5" />Ver</button>}
    </div></td>
  </tr>;
}

function PedidoStatus({ status }: { status: EstadoPedido }) {
  const styles: Record<EstadoPedido, string> = {
    borrador: "bg-amber-100 text-amber-800",
    confirmado: "bg-orange-100 text-orange-800",
    pendiente_homologacion: "bg-violet-100 text-violet-800",
    habilitado_produccion: "bg-emerald-100 text-emerald-800",
    en_produccion: "bg-blue-100 text-blue-800",
    finalizado: "bg-slate-100 text-slate-800",
    cancelado: "bg-rose-100 text-rose-800",
  };
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}>{getPedidoEstadoLabel(status)}</span>;
}

function Pendientes({ estado, ordenes }: { estado: EstadoPedido; ordenes?: OrdenesPedido }) {
  if (estado === "habilitado_produccion") return <span className="mt-1 block text-xs text-muted-foreground">Listo para programar</span>;
  return pendientesPedido(estado, ordenes).map(texto => <span key={texto} className="mt-1 block text-xs text-muted-foreground">{texto}</span>);
}

function identificacionProducto(line: PedidoConDetalles["detalles"][number]) {
  // El backend entrega el estado vigente del catálogo en producto_version.
  // El snapshot se conserva como respaldo para registros históricos.
  const codigo = line.producto_version?.codigo ?? line.especificacion_snapshot?.codigo;
  const numeroVersion =
    line.producto_version?.numero_version ??
    line.especificacion_producto_solicitado_version?.version;
  const estadoRaw =
    line.producto_version?.estado_homologacion ??
    line.especificacion_snapshot?.estado_homologacion;

  const estadoNormalizado = String(estadoRaw ?? "").trim().toLowerCase().replaceAll("_", " ");
  const estadoHomologacion = !estadoNormalizado
    ? line.especificacion_snapshot?.tipo === "solicitado" ? "Producto nuevo" : "Homologación no disponible"
    : estadoNormalizado === "homologado"
      ? "Homologado"
      : estadoNormalizado === "rechazado"
        ? "Rechazado"
        : "No homologado";

  return [codigo ? `Nro ${codigo}` : "Sin código", numeroVersion && `Versión ${numeroVersion}`, estadoHomologacion].filter(Boolean).join(" · ");
}

function nombreProducto(line: PedidoConDetalles["detalles"][number]) {
  return line.especificacion_snapshot?.nombre || line.especificacion_snapshot?.descripcion || line.producto_version?.nombre
    || line.especificacion_producto_solicitado_version?.categoria || "Producto solicitado";
}

function ConfirmarPedidoModal({
  pedidoId, pedido, usuarioNombre, isSubmitting, onClose, onConfirm,
}: {
  pedidoId: number; pedido: Pedido; usuarioNombre: string; isSubmitting: boolean;
  onClose: () => void; onConfirm: (observaciones: string) => void;
}) {
  const { data, isLoading, isError } = usePedidoConDetalles(pedidoId);
  const [observaciones, setObservaciones] = useState("");
  const [aceptacion, setAceptacion] = useState(false);
  const order = data?.pedido;
  const ejecutiva = order?.cuenta_comercial.ejecutivo_nombre;
  const revisable = Boolean(data && !isLoading && !isError && data.detalles.length > 0);

  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3 sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget && !isSubmitting) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="confirm-order-title" className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-background shadow-xl">
      <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h2 id="confirm-order-title" className="text-lg font-semibold">Confirmar pedido {pedido.numero}</h2><PedidoStatus status={pedido.estado} /></div>
          {order && <DatosPedido order={order} />}
        </div>
        <button type="button" onClick={onClose} disabled={isSubmitting} className="shrink-0 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50">Cerrar</button>
      </header>
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {isLoading ? <p className="p-8 text-center text-sm text-muted-foreground">Cargando pedido…</p>
          : isError || !data ? <p role="alert" className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">No se pudo cargar el pedido, así que no se puede confirmar.</p>
            : <>
              {!ejecutiva
                ? <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Este cliente no tiene ejecutiva asignada. Si eres ejecutiva comercial, quedará a tu nombre al confirmar; si no, asígnala antes en la ficha del cliente.</p>
                : ejecutiva !== usuarioNombre && <p className="text-sm">Ejecutiva del cliente: <strong>{ejecutiva}</strong></p>}
              <CondicionesPedido data={data} />
              <div>
                <TituloProductos cantidad={data.cantidad_detalles} />
                {data.detalles.length
                  ? <div className="space-y-4">{data.detalles.map((line, index) => <ProductoPedido key={line.id} line={line} data={data} orden={index + 1} />)}</div>
                  : <p role="alert" className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">El pedido no tiene productos vigentes para revisar.</p>}
              </div>
              <label className="block space-y-1 text-sm font-medium">Observaciones de la confirmación (opcional)<textarea value={observaciones} onChange={event => setObservaciones(event.target.value)} rows={2} maxLength={1000} className="w-full resize-y rounded-md border border-border bg-background px-3 py-2 text-sm font-normal text-foreground outline-none focus:ring-2 focus:ring-primary/30" /></label>
            </>}
      </div>
      {revisable && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-4">
        <label className="flex min-w-0 flex-1 basis-72 cursor-pointer items-start gap-2.5 text-sm"><input type="checkbox" checked={aceptacion} onChange={event => setAceptacion(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" /><span>Revisé los productos, las cantidades, la entrega y el pago.</span></label>
        <button type="button" onClick={() => onConfirm(observaciones.trim())} disabled={!aceptacion || isSubmitting} title={aceptacion ? undefined : "Marca la casilla para confirmar"} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" />}Confirmar pedido</button>
      </footer>}
    </section>
  </div>;
}

/* Lo que comparten la confirmación y el detalle del pedido. */

function DatosPedido({ order }: { order: PedidoConDetalles["pedido"] }) {
  return <p className="mt-1 text-sm text-muted-foreground"><strong className="font-semibold text-foreground">{order.cuenta_comercial.nombre || "—"}</strong> · Oferta {order.cotizacion_version.cotizacion_numero} V{String(order.version_cotizacion_vigente?.numero ?? order.cotizacion_version.version).padStart(2, "0")} · Pedido del {formatDate(order.fecha_pedido)}</p>;
}

const versionActual = ({ pedido }: PedidoConDetalles) => pedido.version_cotizacion_vigente ?? pedido.cotizacion_version;

/** Entrega, pago y observaciones que aceptó el cliente. */
function CondicionesPedido({ data }: { data: PedidoConDetalles }) {
  const order = data.pedido;
  const { moneda, precio_total } = versionActual(data);
  const condiciones = data.historial_versiones.find(version => version.vigente)?.condiciones_comerciales ?? {};
  const total = Number(precio_total ?? 0);
  const anticipo = Number(order.anticipo_recibido ?? 0);
  const excedente = Math.max(0, anticipo - total);
  const observaciones = [...new Set([order.observaciones, condiciones.observaciones_comerciales].map(textoCondicion).filter(Boolean))];
  return <>
    <div className="grid gap-4 md:grid-cols-2">
      <Seccion titulo="Entrega"><Filas filas={[
        ["Fecha comprometida", formatDate(order.fecha_entrega_comprometida), true],
        ...condicionesEntrega(condiciones),
      ]} /></Seccion>
      <Seccion titulo="Pago"><Filas filas={[
        ["Total del pedido", money(total, moneda)],
        ["Anticipo recibido", money(anticipo, moneda)],
        ["Saldo por cobrar", money(Math.max(0, total - anticipo), moneda), true],
        ["Forma de pago", textoCondicion(condiciones.forma_pago)],
      ]} /></Seccion>
    </div>
    {excedente > 0 && <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      El anticipo supera el total del pedido por {money(excedente, moneda)}. Requiere gestión manual.
    </div>}
    {observaciones.length > 0 && <Seccion titulo="Observaciones">{observaciones.map(texto => <p key={texto} className="whitespace-pre-wrap text-sm">{texto}</p>)}</Seccion>}
  </>;
}

function TituloProductos({ cantidad }: { cantidad: number }) {
  return <div className="mb-2 flex items-center gap-2"><PackageCheck className="h-4 w-4 text-primary" /><h3 className="font-semibold">Productos ({cantidad})</h3></div>;
}

/** Lo que pidió el cliente y su equivalencia: el peso, o las unidades si compra por kg. */
function CantidadPedida({ line }: { line: PedidoConDetalles["detalles"][number] }) {
  const porKg = esPorKg(line.unidad_comercial);
  const salen = porKg ? unidadesASalir(line.cantidad, line.peso_unitario_kg) : null;
  const kilos = kilosDeLinea(line);
  return <>
    <DetailValue label="Cantidad" value={cantidadConUnidad(line.cantidad, line.unidad_comercial || line.producto_version?.unidad_medida)} />
    {porKg
      ? <DetailValue label="Unidades a salir" value={salen === null ? "—" : `≈ ${numero(salen, 0)} ${nombreUnidades(line.especificacion_snapshot?.especificacion_bobina ? "bobina" : "bolsa")}`} />
      : <DetailValue label="Peso" value={kilos ? `${numero(kilos)} kg` : "—"} />}
  </>;
}

function ProductoPedido({ line, data, orden, children }: { line: PedidoConDetalles["detalles"][number]; data: PedidoConDetalles; orden?: number; children?: ReactNode }) {
  const { moneda } = versionActual(data);
  const entregaPropia = line.fecha_entrega_comprometida && formatDate(line.fecha_entrega_comprometida) !== formatDate(data.pedido.fecha_entrega_comprometida);
  return <Seccion titulo={`${orden ? `${orden}. ` : ""}${nombreProducto(line)}`} ayuda={identificacionProducto(line)}
    extra={line.estado_revision_tecnica && <span className="order-last text-xs text-muted-foreground">Revisión técnica: <TechnicalStatus status={line.estado_revision_tecnica} /></span>}>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <CantidadPedida line={line} />
      <DetailValue label="Precio por kg" value={money(line.precio_unitario, moneda)} />
      <DetailValue label="Subtotal" value={money(line.precio_total, moneda)} />
    </div>
    {entregaPropia && <p className="mt-2 text-sm">Este producto se entrega el <strong>{formatDate(line.fecha_entrega_comprometida)}</strong>.</p>}
    {line.observacion_tecnica && <p className="mt-2 whitespace-pre-wrap text-sm text-orange-800">Producción: {line.observacion_tecnica}</p>}
    {line.observaciones && <p className="mt-2 whitespace-pre-wrap text-sm">Observaciones: {line.observaciones}</p>}
    <AcceptedSpecification line={line} />
    {children}
  </Seccion>;
}

const primeraPorAprobar = (data?: PedidoConDetalles) => data?.pedido.puede_aprobar_ordenes
  ? data.detalles.flatMap(line => line.ordenes_revision ?? []).find(orden => orden.estado === "pendiente")?.id ?? null
  : null;

/** Con una OT por aprobar abre la revisión del producto; si no, o si se pide `completo`, todo el pedido. */
function PedidoModal({ pedidoId, completo, onClose }: { pedidoId: number; completo: boolean; onClose: () => void }) {
  const { data } = usePedidoConDetalles(pedidoId);
  const [vista, setVista] = useState<"revision" | "completo" | null>(completo ? "completo" : null);
  // Se decide una vez: al aprobar la última OT la ventana no cambia sola.
  if (!vista && data) setVista(primeraPorAprobar(data) ? "revision" : "completo");
  return vista === "revision" && data
    ? <RevisarOTModal data={data} onClose={onClose} onVerPedido={() => setVista("completo")} />
    : <PedidoDetailModal pedidoId={pedidoId} onClose={onClose} />;
}

/** Solo el producto y lo que cambió Producción: la entrega y el pago ya se revisaron al confirmar. */
function RevisarOTModal({ data, onClose, onVerPedido }: { data: PedidoConDetalles; onClose: () => void; onVerPedido: () => void }) {
  const order = data.pedido;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="revisar-ot-title" className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-border bg-background shadow-xl">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-background px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h2 id="revisar-ot-title" className="text-lg font-semibold">Revisar órdenes de trabajo · {order.numero}</h2><PedidoStatus status={order.estado} /></div>
          <p className="mt-1 text-sm text-muted-foreground"><strong className="font-semibold text-foreground">{order.cuenta_comercial.nombre || "—"}</strong> · Entrega {formatDate(order.fecha_entrega_comprometida)}</p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <button type="button" onClick={onVerPedido} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">Ver pedido completo</button>
          <button type="button" onClick={onClose} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">Cerrar</button>
        </div>
      </header>
      <div className="space-y-4 p-5">
        {data.detalles.map((line, index) => <Seccion key={line.id} titulo={`${index + 1}. ${nombreProducto(line)}`} ayuda={identificacionProducto(line)}>
          {(line.ordenes_revision ?? []).length > 0
            ? <RevisionComercialOT line={line} canReview={Boolean(order.puede_aprobar_ordenes)} ordenDestacada={null} ficha={<section aria-label="Lo que confirmó el cliente">
              <h4 className="mb-2 text-sm font-semibold">Lo que confirmó el cliente</h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><CantidadPedida line={line} /></div>
              <AcceptedSpecification line={line} />
            </section>} />
            : <p className="text-sm text-muted-foreground">Producción todavía no generó la orden de trabajo de este producto.</p>}
        </Seccion>)}
      </div>
    </section>
  </div>;
}

function PedidoDetailModal({ pedidoId, onClose }: { pedidoId: number; onClose: () => void }) {
  const { data, isLoading, isError } = usePedidoConDetalles(pedidoId);
  const order = data?.pedido;
  const pendientes = order ? pendientesPedido(order.estado, order.ordenes) : [];
  // Al abrir, muestra la primera OT que le toca revisar a la ejecutiva.
  const ordenPorAprobar = primeraPorAprobar(data);
  const esOficial = order && ["habilitado_produccion", "en_produccion", "finalizado"].includes(order.estado);

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="pedido-detail-title" className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-border bg-background shadow-xl">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-background px-5 py-4">
        <div><div className="flex flex-wrap items-center gap-2"><h2 id="pedido-detail-title" className="text-lg font-semibold">{order ? `Pedido ${order.numero}` : "Detalle del pedido"}</h2>{order && <PedidoStatus status={order.estado} />}</div>{order && <DatosPedido order={order} />}</div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          {esOficial && <Link to={`/produccion/pedidos-ids/${pedidoId}`} className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Ver seguimiento de producción</Link>}
          {order && <RegistrarReclamoBoton cliente={order.cuenta_comercial.id} pedido={{ id: pedidoId, numero: order.numero }} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted" />}
          <button type="button" onClick={onClose} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">Cerrar</button>
        </div>
      </header>
      {isLoading ? <p className="p-8 text-center text-sm text-muted-foreground">Cargando detalle…</p>
        : isError || !data ? <p role="alert" className="p-8 text-center text-sm text-destructive">No se pudo cargar el detalle del pedido.</p>
          : <div className="space-y-5 p-5">
            {pendientes.length > 0 && <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              {!esOficial && "Será oficial con todas sus órdenes de trabajo aprobadas y sus productos homologados."}
              <strong className="ml-1">Falta: {pendientes.join(" · ")}.</strong>
            </div>}
            <CondicionesPedido data={data} />
            <div>
              <TituloProductos cantidad={data.cantidad_detalles} />
              {data.detalles.length ? <div className="space-y-4">{data.detalles.map(line => <ProductoPedido key={line.id} line={line} data={data}>
                {(line.ordenes_revision ?? []).length > 0 && <section aria-label="Órdenes de trabajo" className="mt-3 border-t border-border pt-3">
                  <h4 className="mb-2 text-sm font-semibold">Órdenes de trabajo</h4>
                  <RevisionComercialOT line={line} canReview={Boolean(order?.puede_aprobar_ordenes)} ordenDestacada={ordenPorAprobar} />
                </section>}
              </ProductoPedido>)}</div> : <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">El pedido no tiene productos asociados.</p>}
            </div>
            <OrderVersionHistory versions={data.historial_versiones} currency={versionActual(data).moneda} />
          </div>}
    </section>
  </div>;
}

const TECHNICAL_LABELS: Record<string, string> = {
  material: "Material", capas: "Capas", cara_impresion: "Cara de impresión", tratamiento_impresion: "Tratamiento de impresión",
  tipo_impresion: "Tipo de impresión", apto_alimento: "Apto para alimentos", micraje: "Micraje", color_bolsa: "Color",
  impresion: "Impresión", color_impresion: "Colores de impresión", metros: "Metros", refilado: "Refilado", laminado: "Laminado",
  medio: "Medio",
  tipo_impresion_cara_a: "Tipo de impresión cara A", tipo_impresion_cara_b: "Tipo de impresión cara B",
  colores_cara_a: "Colores cara A", colores_cara_b: "Colores cara B", numero_rodillo_cara_a: "Rodillo cara A", numero_rodillo_cara_b: "Rodillo cara B",
  denominacion_arte_cara_a: "Arte cara A", denominacion_arte_cara_b: "Arte cara B",
  distancias_arte_cara_a: "Ubicación del arte cara A", distancias_arte_cara_b: "Ubicación del arte cara B", observaciones: "Otras observaciones",
  ancho_doblado: "Ancho doblado", ancho_desdoblado: "Ancho desarrollado", largo_doblado: "Largo doblado",
  largo_desdoblado: "Largo desarrollado", fuelle: "Fuelle", fuelle_izquierdo: "Fuelle izquierdo", fuelle_derecho: "Fuelle derecho",
  fuelle_inferior: "Fuelle inferior", fuelle_superior: "Fuelle superior", tipo_troquel: "Tipo de troquel", tipo_sello: "Tipo de sello",
  pestana: "Pestaña", acabado_especial: "Acabado especial", otras_caracteristicas: "Otras características", ancho: "Ancho",
  configuracion_pelicula: "Configuración de película", diametro: "Diámetro", diametro_nucleo: "Diámetro del núcleo",
  tipo_nucleo: "Tipo de núcleo", peso: "Peso", longitud: "Metros por rollo",
};

const TECHNICAL_METADATA = new Set(["id", "created_at", "updated_at"]);

function readableSnapshotValue(value: SnapshotValor, key?: string): string {
  if (Array.isArray(value)) return value.map(item => readableSnapshotValue(item)).filter(Boolean).join(", ");
  if (value && typeof value === "object" && !Object.keys(value).length) return key?.startsWith("distancias_arte") ? "Centrado" : "";
  if (value && typeof value === "object") return Object.entries(value)
    .filter(([childKey, childValue]) => !isTechnicalMetadata(childKey) && hasDisplayValue(childValue))
    .map(([childKey, childValue]) => `${TECHNICAL_LABELS[childKey] ?? humanizeKey(childKey)}: ${readableSnapshotValue(childValue, childKey)}`)
    .join(" · ");
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (value === null || value === "") return "";
  const unit = key === "micraje" ? " micras" : ["ancho", "ancho_doblado", "ancho_desdoblado", "largo_doblado", "largo_desdoblado", "fuelle_izquierdo", "fuelle_derecho", "fuelle_inferior", "fuelle_superior", "diametro", "diametro_nucleo"].includes(key ?? "") ? " cm" : key === "peso" ? " kg" : key === "longitud" || key === "metros" ? " m" : "";
  if (unit && Number.isFinite(Number(value))) return `${numero(String(value), 2)}${unit}`;
  // Las opciones llegan como «una_cara»: se leen como «Una cara».
  return /^[a-z]+(_[a-z]+)*$/.test(String(value)) ? humanizeKey(String(value)) : `${String(value)}${unit}`;
}

function isTechnicalMetadata(key: string) {
  return TECHNICAL_METADATA.has(key) || key.endsWith("_id");
}

function hasDisplayValue(value: SnapshotValor) {
  return value !== null && value !== "" && (!Array.isArray(value) || value.length > 0);
}

function humanizeKey(key: string) {
  return key.replaceAll("_", " ").replace(/^./, first => first.toUpperCase());
}

/** Lo que ya se muestra arriba o en el encabezado del producto no se repite en «Más datos técnicos». */
const YA_MOSTRADOS = new Set([
  "numero_version", "version", "estado", "material", "color_bolsa", "micraje", "capas", "impresion", "color_impresion", "tipo_sello", "tipo_troquel",
  "otras_caracteristicas", "ancho_doblado", "ancho_desdoblado", "largo_doblado", "largo_desdoblado", "fuelle", "fuelle_izquierdo", "fuelle_derecho",
  "fuelle_inferior", "fuelle_superior", "ancho", "longitud", "diametro", "diametro_nucleo",
]);

const medidas = (...valores: Array<SnapshotValor | undefined>) => {
  const conValor = valores.filter(valor => Number(valor) > 0);
  return conValor.length ? `${conValor.map(valor => numero(String(valor), 2)).join(" × ")} cm` : "";
};

function AcceptedSpecification({ line }: { line: PedidoConDetalles["detalles"][number] }) {
  const snapshot = line.especificacion_snapshot;
  const version = (snapshot?.version ?? legacyVersion(line) ?? {}) as Record<string, SnapshotValor>;
  const bag = snapshot?.especificacion_bolsa ?? {};
  const bobbin = snapshot?.especificacion_bobina ?? {};
  const texto = (key: string, ...sources: Array<Record<string, SnapshotValor>>) =>
    sources.map(source => readableSnapshotValue(source[key] ?? null, key)).find(Boolean) ?? "";

  const desarrolladas = medidas(bag.ancho_desdoblado, bag.largo_desdoblado);
  const dobladas = medidas(bag.ancho_doblado, bag.largo_doblado);
  const dosMedidas = Boolean(desarrolladas && dobladas && desarrolladas !== dobladas);
  const fuelles = ([["izquierdo", "derecho", "Laterales"], ["superior", "inferior", "Superior e inferior"]] as const).flatMap(([uno, otro, ambos]) => {
    const [a, b] = [Number(bag[`fuelle_${uno}`]) || 0, Number(bag[`fuelle_${otro}`]) || 0];
    if (a && a === b) return [`${ambos} ${numero(a, 2)} cm`];
    return ([[uno, a], [otro, b]] as const).filter(([, medida]) => medida > 0).map(([lado, medida]) => `${humanizeKey(lado)} ${numero(medida, 2)} cm`);
  });
  const colores = texto("color_impresion", version);
  const campos: Array<[string, string]> = [
    [dosMedidas ? "Medidas desarrolladas" : "Medidas (ancho × largo)", desarrolladas || dobladas],
    ["Medidas dobladas", dosMedidas ? dobladas : ""],
    ["Fuelle", bag.fuelle === false ? "" : fuelles.join(" · ") || (bag.fuelle ? "Sí" : "")],
    ["Ancho", medidas(bobbin.ancho) || medidas(bobbin.ancho_desdoblado) || medidas(bobbin.ancho_doblado)],
    ["Metros por rollo", texto("longitud", bobbin)],
    ["Diámetro", medidas(bobbin.diametro)],
    ["Diámetro del núcleo", medidas(bobbin.diametro_nucleo)],
    ["Material", texto("material", version)],
    ["Color", texto("color_bolsa", version)],
    ["Micraje", texto("micraje", version)],
    ["Capas", texto("capas", version)],
    ["Impresión", version.impresion === false ? "Sin impresión" : colores || (version.impresion ? "Sí" : "")],
    ["Sello", texto("tipo_sello", bag)],
    ["Troquel", texto("tipo_troquel", bag)],
  ];
  const otras = texto("otras_caracteristicas", version, bag, bobbin);
  // En una bobina los metros por rollo ya salen arriba.
  const oculto = (key: string) => isTechnicalMetadata(key) || YA_MOSTRADOS.has(key) || (key === "metros" && hasDisplayValue(bobbin.longitud ?? null));
  const demas = [version, bag, bobbin].flatMap(source => Object.entries(source))
    .filter(([key]) => !oculto(key))
    .map(([key, item]) => [TECHNICAL_LABELS[key] ?? humanizeKey(key), readableSnapshotValue(item, key)] as const)
    .filter(([, item]) => item);

  return <section aria-label="Características" className="mt-3 border-t border-border pt-3">
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{campos.filter(([, item]) => item).map(([label, item]) => <DatoTecnico key={label} label={label} value={item} />)}</dl>
    {otras && <p className="mt-3 whitespace-pre-wrap break-words text-sm"><span className="text-muted-foreground">Otras características: </span>{otras}</p>}
    {demas.length > 0 && <details className="mt-3">
      <summary className="cursor-pointer text-xs font-medium text-primary">Más datos técnicos</summary>
      <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">{demas.map(([label, item], index) => <DatoTecnico key={`${label}-${index}`} label={label} value={item} />)}</dl>
    </details>}
  </section>;
}

function DatoTecnico({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-[11px] font-medium text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-sm">{value}</dd></div>;
}

function legacyVersion(line: PedidoConDetalles["detalles"][number]): Record<string, SnapshotValor> | undefined {
  const product = line.producto_version;
  const requested = line.especificacion_producto_solicitado_version;
  if (product) return {
    material: product.material, capas: product.capas, micraje: product.micraje, color_bolsa: product.color_bolsa,
    impresion: product.impresion, color_impresion: product.color_impresion,
  };
  if (requested) return {
    material: requested.material, capas: requested.capas, micraje: requested.micraje, impresion: requested.impresion,
    color_impresion: requested.color_impresion, tratamiento_impresion: requested.tratamiento_impresion,
    apto_alimento: requested.apto_alimento, otras_caracteristicas: requested.otras_caracteristicas,
  };
  return undefined;
}

const LUGARES: Record<string, string> = {
  casa_matriz: "INPLAZ · Casa Matriz", cliente: "Ubicación del cliente", envio_interior: "Envío al interior", sucursal: "Recojo en sucursal",
};
const INICIOS: Record<string, string> = { confirmacion: "La confirmación", anticipo: "El anticipo", emision: "La emisión" };
const DEPARTAMENTOS: Record<string, string> = {
  LP: "La Paz", CB: "Cochabamba", SC: "Santa Cruz", OR: "Oruro", PT: "Potosí", CH: "Chuquisaca", TJ: "Tarija", BN: "Beni", PD: "Pando",
};

const textoCondicion = (valor: SnapshotValor | undefined) => String(valor ?? "").trim();

function condicionesEntrega(condiciones: Record<string, SnapshotValor>): Fila[] {
  const dato = (clave: string) => textoCondicion(condiciones[clave]);
  const lugar = dato("tipo_lugar_entrega");
  const dias = dato("plazo_entrega_dias");
  const sucursal = dato("sucursal_inplaz");
  // En Casa Matriz el departamento no agrega nada.
  const destino = lugar === "casa_matriz" ? [] : [sucursal && (/^[a-z_]+$/.test(sucursal) ? humanizeKey(sucursal) : sucursal), dato("ciudad_destino"), DEPARTAMENTOS[dato("departamento_destino")] ?? dato("departamento_destino")];
  return [
    ["Plazo", dias && `${dias} días ${dato("tipo_dias") === "habiles" ? "hábiles" : "calendario"}`],
    ["Se cuenta desde", INICIOS[dato("inicio_plazo")] ?? ""],
    ["Lugar", [...new Set([LUGARES[lugar] ?? lugar, ...destino])].filter(Boolean).join(" · ")],
  ];
}

/** Dato, valor y si se resalta. */
type Fila = [string, string, boolean?];

function Filas({ filas }: { filas: Fila[] }) {
  return <dl className="divide-y divide-border">{filas.filter(([, valor]) => valor).map(([dato, valor, resaltar]) => <div key={dato} className="flex items-baseline justify-between gap-4 py-1.5 text-sm first:pt-0 last:pb-0">
    <dt className="shrink-0 text-muted-foreground">{dato}</dt>
    <dd className={`min-w-0 break-words text-right ${resaltar ? "font-bold" : ""}`}>{valor}</dd>
  </div>)}</dl>;
}

function TechnicalStatus({ status }: { status: PedidoConDetalles["detalles"][number]["estado_revision_tecnica"] }) {
  const labels = { pendiente: "Pendiente", aprobado: "Aprobado", observado: "Observado" } as const;
  return <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${status === "aprobado" ? "bg-emerald-100 text-emerald-800" : status === "observado" ? "bg-orange-100 text-orange-800" : status === "pendiente" ? "bg-amber-100 text-amber-800" : "bg-muted text-muted-foreground"}`}>{status ? labels[status] : "Sin revisión"}</span>;
}

/** Con una sola versión no hay historial: es la que ya se ve arriba. */
function OrderVersionHistory({ versions, currency }: { versions: PedidoConDetalles["historial_versiones"]; currency: "BOB" | "USD" }) {
  if (versions.length < 2) return null;
  return <Seccion titulo={`Versiones aceptadas (${versions.length})`} suave>
    <div className="divide-y divide-border">{versions.map(version => <article key={version.id} className="py-2.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p><strong>R{String(version.numero).padStart(2, "0")}</strong>{version.vigente && <span className="ml-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">Vigente</span>} <span className="text-xs text-muted-foreground">Aceptada el {formatDate(version.fecha_aceptacion)}{version.revision_tecnica && ` · Revisión técnica ${version.revision_tecnica.estado}`}</span></p>
        <p className="font-semibold">{money(version.precio_total, version.moneda ?? currency)}</p>
      </div>
      {!version.vigente && version.detalles.length > 0 && <details className="mt-1">
        <summary className="cursor-pointer text-xs font-medium text-primary">Ver qué tenía esta versión</summary>
        {version.detalles.map(detail => <div key={detail.id} className="mt-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium">{nombreProducto(detail)} · {cantidadConUnidad(detail.cantidad, detail.unidad_comercial)}</p>
          {detail.observacion_tecnica && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">Producción: {detail.observacion_tecnica}</p>}
          <AcceptedSpecification line={detail} />
        </div>)}
      </details>}
    </article>)}</div>
  </Seccion>;
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[11px] font-medium text-muted-foreground">{label}</p><p className="mt-1 break-words text-sm">{value}</p></div>;
}
