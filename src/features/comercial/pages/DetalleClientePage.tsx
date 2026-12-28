import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileText,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShoppingCart,
  MessageCircle,
  UserPlus,
  ContactRound,
  RotateCcw,
  Star,
  Trash2,
  Save,
  X,
} from "lucide-react";

import {
  useCuentaComercial,
  useActividadesComerciales,
  useSolicitudesComerciales,
  usePedidos,
  useContactosComerciales,
  useCreateContactoComercial,
  useUpdateContactoComercial,
  useDesactivarContactoComercial,
} from "../comercial.hooks";

import type {
  ActividadComercial,
  SolicitudComercial,
  Pedido,
  ContactoComercial,
  ContactoComercialCreate,
  ContactoComercialUpdate,
} from "../comercial.types";

import { nombreEtapa } from "../clientes.model";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  getActividadIcon,
  getActividadTipoLabel,
  getClientName,
  getInitials,
  getPedidoEstadoLabel,
  getSolicitudEstadoLabel,
} from "../utils/comercial.formatters";
import { CampoCorreo, CampoTelefono } from "@/features/comercial/components/CamposContacto";
import { primerError, textoDocumento } from "../utils/datosContacto";
import Toast from "@/components/ui/Toast";
import FichaGeneralEditable from "@/features/comercial/components/FichaGeneralEditable";
import UbicacionesComercialesSection from "@/features/comercial/components/UbicacionesComercialesSection";
import TablaCliente from "@/features/comercial/components/TablaCliente";
import DocumentacionCuentaSection from "@/features/comercial/components/DocumentacionCuentaSection";
import ComunicacionesModal from "@/features/comercial/components/ComunicacionModal";
const SECCIONES = ["resumen", "ofertas", "pedidos", "contactos", "actividades", "documentos"] as const;
type DetailTab = (typeof SECCIONES)[number];
const ACTIVIDADES_A_LA_VISTA = 5;
const PEDIDOS_EN_RESUMEN = 3;
const PEDIDOS_POR_PAGINA = 10;
const CELDA = "px-4 py-3 align-middle";

const filtroPedidos = (cuenta: number, pagina = 1, busqueda = "", estado = "") => ({
  cuenta_comercial: cuenta, page: pagina, page_size: PEDIDOS_POR_PAGINA,
  ...(busqueda && { search: busqueda }), ...(estado && { estado }),
});

const OFERTA_TERMINADA = new Set<SolicitudComercial["estado"]>([
  "confirmada", "convertida", "rechazada", "cerrada_sin_respuesta", "vencida", "cancelada",
]);

import MotivoCierre, { ETIQUETA_CIERRE } from "@/features/comercial/components/ofertas/MotivoCierre";
import NuevaActividadModal from "@/features/comercial/components/actividades/NuevaActividadModal";
import AvisoCancelada from "@/features/comercial/components/actividades/AvisoCancelada";
import ReclamosCliente from "@/features/reclamos/components/ReclamosCliente";
import HistorialCliente from "@/features/comercial/components/HistorialCliente";
import ActividadMenu from "@/features/comercial/components/actividades/ActividadMenu";
import RegistrarComunicacionModal from "@/features/comercial/components/RegistrarComunicacionModal";

function DetallesCliente() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // La lista envía sus filtros para volver a ella tal como estaba.
  const location = useLocation();
  const volverA = `/clientes${(location.state as { filtros?: string } | null)?.filtros ?? ""}`;

  /*
   * El id viene de la URL como string.
   *
   * Ejemplo:
   * /clientes/15
   *
   * useParams() devuelve:
   * { id: "15" }
   *
   * Lo convertimos a número porque los hooks
   * esperan un identificador numérico.
   */
  const clienteId = Number(id);

  /*
   * ============================================================
   * DATOS DEL CLIENTE
   * ============================================================
   */

  const {
    data: cliente,
    isLoading,
    isError,
    error,
  } = useCuentaComercial(clienteId);


  /*
   * ============================================================
   * HISTORIAL COMERCIAL
   * ============================================================
   *
   * Los tres endpoints utilizan el filtro:
   *
   * ?cuenta_comercial={clienteId}
   *
   * Estos filtros ya fueron verificados en backend.
   */

  const {
    data: actividades = [],
    isLoading: isLoadingActividades,
  } = useActividadesComerciales({
    cuenta_comercial: clienteId,
  });

  const {
    data: solicitudes = [],
    isLoading: isLoadingSolicitudes,
  } = useSolicitudesComerciales({
    cuenta_comercial: clienteId,
  });

  // Los pedidos llegan por páginas: lo que está en curso se pide aparte para que
  // un pedido antiguo sin terminar no quede fuera del resumen.
  const { data: primerosPedidos } = usePedidos(filtroPedidos(clienteId));
  const totalPedidos = primerosPedidos?.count ?? 0;
  const porProducir = usePedidos({ cuenta_comercial: clienteId, estado: "comercial", page_size: PEDIDOS_EN_RESUMEN });
  const enProduccion = usePedidos({ cuenta_comercial: clienteId, estado: "en_produccion", page_size: PEDIDOS_EN_RESUMEN });
  const isLoadingPedidos = porProducir.isLoading || enProduccion.isLoading;

  /*
   * Estado del modal de edición.
   */
  /*
   * Pestaña activa dentro del detalle del cliente.
   */
  // La sección queda en la dirección: al volver de una oferta se abre la misma.
  const [params, setParams] = useSearchParams();
  const activeTab: DetailTab = SECCIONES.find((item) => item === params.get("seccion")) ?? "resumen";
  /** Al venir de «falta una dirección», la sección abre directamente el formulario. */
  const [crearAlAbrir, setCrearAlAbrir] = useState<"contacto" | "direccion" | null>(null);
  const [verDatos, setVerDatos] = useState(false);
  const [datosGuardados, setDatosGuardados] = useState(false);
  const [verTerminadas, setVerTerminadas] = useState(false);
  const [todasLasActividades, setTodasLasActividades] = useState(false);
  const cambiarSeccion = (seccion: DetailTab, crear: "contacto" | "direccion" | null = null) => {
    setCrearAlAbrir(crear);
    setParams(seccion === "resumen" ? {} : { seccion }, { replace: true, state: location.state });
  };

  /**
   * ESTADOS PARA ACCIONES DE LA ACTIVIDAD
   */
  const [actividadEditar, setActividadEditar] =
    useState<ActividadComercial | null>(null);

  const [actividadCancelada, setActividadCancelada] =
    useState<ActividadComercial | null>(null);

  const [comunicacionDe, setComunicacionDe] =
    useState<ActividadComercial | null>(null);
  const [nuevaActividad, setNuevaActividad] = useState(false);

  // «Asignar ahora»: lleva al campo cuando la ventana ya está abierta.
  const irAEjecutiva = useRef(false);
  useEffect(() => {
    if (!verDatos || !irAEjecutiva.current) return;
    irAEjecutiva.current = false;
    const campo = document.getElementById("ejecutivo-asignado");
    campo?.scrollIntoView?.({ block: "center" });
    campo?.focus();
  }, [verDatos]);

  /**
   * Pestaña para ver historial comunicaciones
   */
  const [solicitudComunicacionId, setSolicitudComunicacionId] =
    useState<number | null>(null);

  /*
   * ============================================================
   * VALIDACIÓN DEL ID
   * ============================================================
   */

  if (!id || Number.isNaN(clienteId)) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(volverA)}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a clientes
        </button>

        <div className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm text-destructive">
            El identificador del cliente no es válido.
          </p>
        </div>
      </div>
    );
  }

  /*
   * ============================================================
   * ESTADO DE CARGA
   * ============================================================
   */

  if (isLoading) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate(volverA)}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a clientes
        </button>

        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">
            Cargando información del cliente...
          </p>
        </div>
      </div>
    );
  }

  /*
   * ============================================================
   * ESTADO DE ERROR
   * ============================================================
   */

  if (isError || !cliente) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate(volverA)}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a clientes
        </button>

        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="font-semibold text-foreground">
            No se pudo cargar el cliente
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Verifica que el cliente exista y que tengas permisos para
            consultarlo.
          </p>

          {error instanceof Error && (
            <p className="mt-3 text-xs text-destructive">
              {error.message}
            </p>
          )}
        </div>
      </div>
    );
  }

  const proximaActividad = [...actividades]
    .filter(
      (actividad) =>
        actividad.estado !== "completada" &&
        actividad.estado !== "cancelada",
    )
    .sort(
      (a, b) =>
        new Date(a.fecha_programada).getTime() -
        new Date(b.fecha_programada).getTime(),
    )[0];

  /*
   * ============================================================
   * RENDER
   * ============================================================
   */

  const ofertas = [...solicitudes].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  const ofertasEnCurso = ofertas.filter((oferta) => !OFERTA_TERMINADA.has(oferta.estado));
  const totalPedidosEnCurso = (porProducir.data?.count ?? 0) + (enProduccion.data?.count ?? 0);
  const pedidosEnCurso = [...(porProducir.data?.results ?? []), ...(enProduccion.data?.results ?? [])]
    .sort((a, b) => new Date(b.fecha_pedido).getTime() - new Date(a.fecha_pedido).getTime())
    .slice(0, PEDIDOS_EN_RESUMEN);
  const estaPendiente = (actividad: ActividadComercial) => actividad.estado !== "completada" && actividad.estado !== "cancelada";
  const porFecha = (a: ActividadComercial, b: ActividadComercial) => new Date(a.fecha_programada).getTime() - new Date(b.fecha_programada).getTime();
  // Lo pendiente, de lo más próximo a lo más lejano; lo terminado, de lo más reciente a lo más antiguo.
  const pendientes = actividades.filter(estaPendiente).sort(porFecha);
  const terminadas = actividades.filter((actividad) => !estaPendiente(actividad))
    .sort((a, b) => new Date(b.fecha_completada ?? b.fecha_programada).getTime() - new Date(a.fecha_completada ?? a.fecha_programada).getTime());
  const actividadesElegidas = verTerminadas ? terminadas : pendientes;
  const actividadesVisibles = todasLasActividades ? actividadesElegidas : actividadesElegidas.slice(0, ACTIVIDADES_A_LA_VISTA);
  const inactivo = cliente.estado === "inactivo";
  const nombre = getClientName(cliente);
  const persona = cliente.contacto_principal;
  const telefono = persona?.telefono || cliente.telefono;
  const correo = persona?.correo || cliente.correo;
  const faltantes = [
    !cliente.numero_documento && { nombre: "Número de documento", crear: null },
    cliente.contactos_count === 0 && { nombre: "Contacto", crear: "contacto" as const },
    cliente.ubicaciones_count === 0 && { nombre: "Dirección de entrega", crear: "direccion" as const },
  ].filter((item) => item !== false);

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate(volverA)}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a clientes
      </button>

      {/* Quién es y qué se puede hacer: siempre visible */}
      <header className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
              {getInitials(nombre)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-foreground">{nombre}</h1>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{nombreEtapa(cliente.etapa_crm)}</span>
                {inactivo && <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">Inactivo</span>}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {[
                  cliente.razon_social !== nombre && cliente.razon_social,
                  textoDocumento(cliente),
                  cliente.codigo_cliente && `Código ${cliente.codigo_cliente}`,
                ].filter(Boolean).join(" · ") || "Sin documento registrado"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Ejecutiva: <span className="font-medium text-foreground">{cliente.ejecutivo_nombre || "Sin asignar"}</span>
                {!cliente.puede_editar && " · Solo consulta"}
              </p>
            </div>
          </div>
          {!cliente.puede_editar && (
            <button type="button" onClick={() => setVerDatos(true)} className="whitespace-nowrap rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground hover:bg-secondary">Ver datos</button>
          )}
          {cliente.puede_editar && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setVerDatos(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground hover:bg-secondary sm:flex-none"
              >
                <Pencil className="h-4 w-4 shrink-0" />Editar datos
              </button>
              <button
                type="button"
                onClick={() => setNuevaActividad(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground hover:bg-secondary sm:flex-none"
              >
                <CalendarClock className="h-4 w-4 shrink-0" />Agendar llamada o visita
              </button>
              {!inactivo && (
                <Link
                  to={`/requerimientos/?cliente=${clienteId}`}
                  className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 sm:flex-none"
                >
                  <FileText className="h-4 w-4 shrink-0" />Nueva oferta
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

      {!inactivo && cliente.ejecutivo_asignado === null && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-3 text-sm text-foreground">
          <span><strong>Sin ejecutiva asignada.</strong> Quedará a cargo de la ejecutiva que le prepare la primera oferta.</span>
          {cliente.puede_editar && (
            <button
              type="button"
              onClick={() => {
                irAEjecutiva.current = true;
                setVerDatos(true);
              }}
              className="font-semibold underline underline-offset-2"
            >
              Asignar ahora
            </button>
          )}
        </div>
      )}

      <nav aria-label="Secciones del cliente" className="overflow-x-auto border-b border-border">
        <div className="flex min-w-max">
          <TabButton active={activeTab === "resumen"} onClick={() => cambiarSeccion("resumen")}>Resumen</TabButton>
          <TabButton active={activeTab === "ofertas"} onClick={() => cambiarSeccion("ofertas")} count={solicitudes.length}>Ofertas</TabButton>
          <TabButton active={activeTab === "pedidos"} onClick={() => cambiarSeccion("pedidos")} count={totalPedidos}>Pedidos</TabButton>
          <TabButton active={activeTab === "contactos"} onClick={() => cambiarSeccion("contactos")}>Contactos y direcciones</TabButton>
          <TabButton active={activeTab === "actividades"} onClick={() => cambiarSeccion("actividades")}>Actividades e historial</TabButton>
          <TabButton active={activeTab === "documentos"} onClick={() => cambiarSeccion("documentos")}>Documentos</TabButton>
        </div>
      </nav>

      {activeTab === "resumen" && (
        <div className="space-y-5">
          {cliente.puede_editar && faltantes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-3 text-sm text-foreground">
              <span>Para completar la ficha falta:</span>
              {faltantes.map(({ nombre: dato, crear }) => (
                <button key={dato} type="button" onClick={() => (crear ? cambiarSeccion("contactos", crear) : setVerDatos(true))} className="rounded-full border border-amber-500/50 bg-card px-3 py-1 text-xs font-semibold hover:bg-secondary">+ {dato}</button>
              ))}
            </div>
          )}
          <ReclamosCliente clienteId={clienteId} />
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Sin un contacto se muestran los datos principales del cliente. */}
            <Panel
              titulo={persona ? "Contacto principal" : cliente.tipo_persona === "natural" ? "Datos del cliente" : "Datos de la empresa"}
              enlace={persona || !cliente.puede_editar ? "Ver contactos" : "Agregar contacto"}
              onEnlace={() => cambiarSeccion("contactos", persona ? null : "contacto")}
            >
              <div className="space-y-2 p-5 text-sm">
                <p className="font-medium text-foreground">
                  {persona ? nombreContacto(persona) : nombre}
                  {persona?.cargo && <span className="font-normal text-muted-foreground"> · {persona.cargo}</span>}
                </p>
                {!persona && (
                  <p className="text-muted-foreground">
                    {[cliente.razon_social !== nombre && cliente.razon_social, textoDocumento(cliente) || "Sin documento"].filter(Boolean).join(" · ")}
                  </p>
                )}
                {telefono
                  ? <a href={`tel:${telefono}`} className="flex w-fit items-center gap-2 text-primary hover:underline"><Phone className="h-4 w-4" />{telefono}</a>
                  : <p className="flex items-center gap-2 text-muted-foreground"><Phone className="h-4 w-4" />Sin teléfono</p>}
                {correo
                  ? <a href={`mailto:${correo}`} className="flex w-fit items-center gap-2 break-all text-primary hover:underline"><Mail className="h-4 w-4 shrink-0" />{correo}</a>
                  : <p className="flex items-center gap-2 text-muted-foreground"><Mail className="h-4 w-4" />Sin correo</p>}
                <p className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0" />
                  {(cliente.ubicacion_principal
                    ? [cliente.ubicacion_principal.alias, cliente.ubicacion_principal.ciudad, cliente.ubicacion_principal.direccion].filter(Boolean).join(" · ")
                    : cliente.direccion) || "Sin dirección"}
                </p>
              </div>
            </Panel>
            <Panel titulo="Próxima actividad" enlace="Ver todas" onEnlace={() => cambiarSeccion("actividades")}>
              {isLoadingActividades ? <LoadingMessage /> : proximaActividad
                ? <div className="p-5"><NextActivityCard actividad={proximaActividad} /></div>
                : <Vacio>No hay actividades pendientes.</Vacio>}
            </Panel>
            <Panel titulo={`Ofertas en curso (${ofertasEnCurso.length})`} enlace="Ver todas" onEnlace={() => cambiarSeccion("ofertas")}>
              {isLoadingSolicitudes ? <LoadingMessage /> : ofertasEnCurso.length
                ? ofertasEnCurso.slice(0, 3).map((oferta, index, lista) => (
                  <SolicitudRow key={oferta.id} solicitud={oferta} last={index === lista.length - 1} />
                ))
                : <Vacio>No hay ofertas en curso.</Vacio>}
            </Panel>
            <Panel titulo={`Pedidos en curso (${totalPedidosEnCurso})`} enlace="Ver todos" onEnlace={() => cambiarSeccion("pedidos")}>
              {isLoadingPedidos ? <LoadingMessage /> : pedidosEnCurso.length
                ? pedidosEnCurso.map((pedido, index, lista) => (
                  <PedidoRow key={pedido.id} pedido={pedido} last={index === lista.length - 1} />
                ))
                : <Vacio>No hay pedidos en curso.</Vacio>}
            </Panel>
          </div>
        </div>
      )}

      {activeTab === "ofertas" && (
        <section className="rounded-xl border border-border bg-card">
          <TablaCliente
            columnas={["Oferta", "Fecha", "Descripción", "Cantidad", "Entrega", "Estado", ""]}
            items={ofertas}
            cargando={isLoadingSolicitudes}
            placeholder="Buscar oferta"
            textoBusqueda={(oferta) => [`#${oferta.id}`, oferta.descripcion, formatDate(oferta.fecha), getSolicitudEstadoLabel(oferta.estado), oferta.cierre && ETIQUETA_CIERRE[oferta.cierre.tipo]].filter(Boolean).join(" ")}
            vacio={<EmptyState title="Todavía no hay ofertas" description="Usa «Nueva oferta» para preparar la primera." />}
            fila={(oferta) => (
              <>
                <td className={`${CELDA} whitespace-nowrap`}><Link to={`/requerimientos/${oferta.id}`} className="font-medium text-primary hover:underline">Oferta #{oferta.id}</Link></td>
                <td className={`${CELDA} whitespace-nowrap text-muted-foreground`}>{formatDate(oferta.fecha)}</td>
                <td className={CELDA}><p className="line-clamp-2 min-w-40 max-w-md">{oferta.descripcion || "Sin descripción"}</p></td>
                <td className={`${CELDA} whitespace-nowrap`}>
                  {[oferta.cantidad_unidades && `${formatNumber(oferta.cantidad_unidades)} unidades`, oferta.cantidad_kg && `${formatNumber(oferta.cantidad_kg)} kg`].filter(Boolean).join(" · ") || "—"}
                </td>
                <td className={`${CELDA} whitespace-nowrap text-muted-foreground`}>{oferta.fecha_entrega ? formatDate(oferta.fecha_entrega) : "—"}</td>
                <td className={CELDA}>
                  {oferta.cierre
                    ? <MotivoCierre cierre={oferta.cierre} oferta={`Oferta #${oferta.id}`} solicitudId={oferta.id} />
                    : <EstadoSolicitudBadge estado={oferta.estado} />}
                </td>
                <td className={`${CELDA} text-right`}>
                  <BotonFila titulo="Ver comunicaciones" onClick={() => setSolicitudComunicacionId(oferta.id)}><MessageCircle className="h-4 w-4" /></BotonFila>
                </td>
              </>
            )}
          />
        </section>
      )}

      {activeTab === "pedidos" && <PedidosCliente clienteId={clienteId} />}

      {activeTab === "contactos" && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <ContactosComercialesSection cuentaComercialId={clienteId} puedeEditar={cliente.puede_editar} crearAlAbrir={crearAlAbrir === "contacto" && cliente.puede_editar} />
          <UbicacionesComercialesSection cuentaComercialId={clienteId} puedeEditar={cliente.puede_editar} crearAlAbrir={crearAlAbrir === "direccion" && cliente.puede_editar} />
        </div>
      )}

      {activeTab === "actividades" && (
        <div className="grid items-start gap-5 xl:grid-cols-[20rem_minmax(0,1fr)]">
          <section className="rounded-xl border border-border bg-card">
            <header className="border-b border-border px-5 py-4">
              <h2 className="text-base font-semibold text-foreground">Actividades</h2>
              <div role="group" aria-label="Actividades a mostrar" className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1 text-sm font-medium">
                {[{ nombre: "Por hacer", total: pendientes.length, valor: false }, { nombre: "Terminadas", total: terminadas.length, valor: true }].map(({ nombre: opcion, total, valor }) => (
                  <button key={opcion} type="button" aria-pressed={verTerminadas === valor} onClick={() => { setVerTerminadas(valor); setTodasLasActividades(false); }} className={`rounded-md px-2 py-1.5 ${verTerminadas === valor ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                    {opcion} ({total})
                  </button>
                ))}
              </div>
            </header>
            {isLoadingActividades ? <LoadingMessage /> : actividadesVisibles.length > 0
              ? actividadesVisibles.map((actividad, index) => (
                <ActivityRow
                  key={actividad.id}
                  actividad={actividad}
                  last={index === actividadesVisibles.length - 1}
                  puedeGestionar={cliente.puede_editar}
                  onEdit={() => setActividadEditar(actividad)}
                  onCancelada={setActividadCancelada}
                  onRegistrarComunicacion={() => setComunicacionDe(actividad)}
                />
              ))
              : (
                <div className="px-5 py-6 text-center text-sm text-muted-foreground">
                  <p>{verTerminadas ? "Todavía no hay actividades terminadas." : "No hay nada pendiente con este cliente."}</p>
                  {!verTerminadas && cliente.puede_editar && <button type="button" onClick={() => setNuevaActividad(true)} className="mt-2 font-medium text-primary hover:underline">Agendar llamada o visita</button>}
                </div>
              )}
            {actividadesElegidas.length > ACTIVIDADES_A_LA_VISTA && (
              <button type="button" onClick={() => setTodasLasActividades((actual) => !actual)} className="w-full border-t border-border px-5 py-3 text-sm font-medium text-primary hover:bg-secondary/40">
                {todasLasActividades ? "Ver menos" : `Ver las ${actividadesElegidas.length}`}
              </button>
            )}
          </section>
          <HistorialCliente clienteId={clienteId} />
        </div>
      )}

      {verDatos && (
        <FichaGeneralEditable cuenta={cliente} onCerrar={() => setVerDatos(false)} onGuardado={() => { setVerDatos(false); setDatosGuardados(true); }} />
      )}
      <Toast open={datosGuardados} type="success" title="Datos actualizados" description="Los cambios se guardaron correctamente." onClose={() => setDatosGuardados(false)} />

      {activeTab === "documentos" && (
        <div className="space-y-5">
          <DocumentacionCuentaSection cuentaComercialId={clienteId} puedeEditar={cliente.puede_editar} nombreComercial={nombre} />
        </div>
      )}

      {actividadCancelada && <AvisoCancelada actividad={actividadCancelada} onClose={() => setActividadCancelada(null)} />}

      {/* REGISTRAR COMUNICACIÓN */}
      <RegistrarComunicacionModal
        key={comunicacionDe?.id ?? "cerrado"}
        open={comunicacionDe !== null}
        onClose={() => setComunicacionDe(null)}
        solicitudInicial={comunicacionDe?.solicitud_comercial ?? undefined}
        cotizacionVersionInicial={comunicacionDe?.cotizacion_version ?? null}
        actividadComercialInicial={comunicacionDe?.id ?? null}
      />
      <NuevaActividadModal
        open={nuevaActividad || actividadEditar !== null}
        actividad={actividadEditar ?? undefined}
        cuentaComercialInicial={clienteId}
        onClose={() => { setNuevaActividad(false); setActividadEditar(null); }}
      />
      {/* ======================================================
          MODAL COMUNICACIONES
      ======================================================= */}
      {solicitudComunicacionId !== null && (
        <ComunicacionesModal
          open={true}
          solicitudId={solicitudComunicacionId}
          titulo="Historial de comunicaciones"
          subtitulo={`Solicitud #${solicitudComunicacionId}`}
          onClose={() => setSolicitudComunicacionId(null)}
        />
      )}
    </div>
  );
}

/* ============================================================
   CONTACTOS COMERCIALES DE LA CUENTA
============================================================ */

type ContactoFormState = {
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  cargo: string;
  area: string;
  telefono: string;
  correo: string;
  direccion: string;
  es_principal: boolean;
  activo: boolean;
};

const contactoFormInicial: ContactoFormState = {
  nombres: "",
  apellido_paterno: "",
  apellido_materno: "",
  cargo: "",
  area: "",
  telefono: "",
  correo: "",
  direccion: "",
  es_principal: false,
  activo: true,
};

function nombreContacto(contacto: ContactoComercial): string {
  return [
    contacto.nombres,
    contacto.apellido_paterno,
    contacto.apellido_materno,
  ]
    .filter(Boolean)
    .join(" ");
}

function ContactosComercialesSection({
  cuentaComercialId,
  puedeEditar,
  crearAlAbrir = false,
}: {
  cuentaComercialId: number;
  puedeEditar: boolean;
  crearAlAbrir?: boolean;
}) {
  const [mostrarInactivos, setMostrarInactivos] = useState(false);
  const {
    data: contactos = [],
    isLoading,
    isError,
    error,
  } = useContactosComerciales(cuentaComercialId, mostrarInactivos);

  const crearContacto = useCreateContactoComercial();
  const actualizarContacto = useUpdateContactoComercial();
  const desactivarContacto = useDesactivarContactoComercial();

  const [mostrarFormulario, setMostrarFormulario] = useState(crearAlAbrir);
  const [contactoEditar, setContactoEditar] =
    useState<ContactoComercial | null>(null);
  const [contactoDesactivar, setContactoDesactivar] =
    useState<ContactoComercial | null>(null);
  const [formulario, setFormulario] =
    // Solo se abre así cuando el cliente aún no tiene un contacto principal.
    useState<ContactoFormState>({ ...contactoFormInicial, es_principal: crearAlAbrir });
  const [errorFormulario, setErrorFormulario] = useState("");

  // El principal queda siempre primero y los inactivos al final.
  const contactosOrdenados = [...contactos].sort((a, b) =>
    Number(b.activo) - Number(a.activo) || Number(b.es_principal) - Number(a.es_principal) || nombreContacto(a).localeCompare(nombreContacto(b), "es"));

  const guardando =
    crearContacto.isPending || actualizarContacto.isPending;

  const abrirNuevo = () => {
    setContactoEditar(null);
    setFormulario({
      ...contactoFormInicial,
      es_principal: contactos.filter((contacto) => contacto.activo).length === 0,
    });
    setErrorFormulario("");
    setMostrarFormulario(true);
  };

  const abrirEdicion = (contacto: ContactoComercial) => {
    setContactoEditar(contacto);
    setFormulario({
      nombres: contacto.nombres ?? "",
      apellido_paterno: contacto.apellido_paterno ?? "",
      apellido_materno: contacto.apellido_materno ?? "",
      cargo: contacto.cargo ?? "",
      area: contacto.area ?? "",
      telefono: contacto.telefono ?? "",
      correo: contacto.correo ?? "",
      direccion: contacto.direccion ?? "",
      es_principal: contacto.es_principal,
      activo: contacto.activo,
    });
    setErrorFormulario("");
    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    setMostrarFormulario(false);
    setContactoEditar(null);
    setFormulario(contactoFormInicial);
    setErrorFormulario("");
  };

  const cambiarCampo = (
    campo: keyof ContactoFormState,
    valor: string | boolean,
  ) => {
    setErrorFormulario("");
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  };

  const guardarContacto = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorFormulario("");

    if (!formulario.nombres.trim()) {
      setErrorFormulario("Ingresa el nombre del contacto.");
      return;
    }

    const errorDatos = primerError(
      { telefono: formulario.telefono, correo: formulario.correo },
      contactoEditar ?? undefined,
    );
    if (errorDatos) {
      setErrorFormulario(errorDatos);
      return;
    }

    const datos = {
      nombres: formulario.nombres.trim(),
      apellido_paterno: formulario.apellido_paterno.trim(),
      apellido_materno: formulario.apellido_materno.trim(),
      cargo: formulario.cargo.trim(),
      area: formulario.area.trim(),
      telefono: formulario.telefono.trim(),
      correo: formulario.correo.trim(),
      direccion: formulario.direccion.trim(),
      es_principal: formulario.es_principal,
      activo: formulario.activo,
    };

    try {
      if (contactoEditar) {
        const cambios: ContactoComercialUpdate = datos;
        await actualizarContacto.mutateAsync({
          id: contactoEditar.id,
          data: cambios,
        });
      } else {
        const nuevoContacto: ContactoComercialCreate = {
          cuenta_comercial: cuentaComercialId,
          ...datos,
          activo: true,
        };
        await crearContacto.mutateAsync(nuevoContacto);
      }
      cerrarFormulario();
    } catch (err) {
      console.error("Error al guardar el contacto comercial:", err);
      setErrorFormulario(
        err instanceof Error && err.message
          ? err.message
          : "No se pudo guardar el contacto. Verifica los datos e inténtalo nuevamente.",
      );
    }
  };

  const confirmarDesactivacion = async () => {
    if (!contactoDesactivar) return;

    try {
      await desactivarContacto.mutateAsync(contactoDesactivar.id);
      setContactoDesactivar(null);
    } catch (err) {
      console.error("Error al desactivar el contacto comercial:", err);
      setErrorFormulario(
        "No se pudo desactivar el contacto. Inténtalo nuevamente.",
      );
      setContactoDesactivar(null);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex flex-col justify-between gap-4 border-b border-border bg-secondary/20 px-6 py-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ContactRound className="h-5 w-5" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-foreground">Contactos</h2>
              <span className="rounded-full bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">{contactos.filter((contacto) => contacto.activo).length}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Con quién se habla en este cliente.{" "}
              <button type="button" onClick={() => setMostrarInactivos((value) => !value)} className="font-medium text-primary hover:underline">
                {mostrarInactivos ? "Ocultar inactivos" : "Ver inactivos"}
              </button>
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {puedeEditar && <button type="button" onClick={abrirNuevo} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
            <UserPlus className="h-4 w-4" /> Agregar contacto
          </button>}
        </div>
      </div>

      {isLoading ? (
        <LoadingMessage />
      ) : isError ? (
        <div className="px-6 py-5">
          <p className="text-sm text-destructive">
            No se pudieron cargar los contactos comerciales.
          </p>
          {error instanceof Error && (
            <p className="mt-1 text-xs text-muted-foreground">
              {error.message}
            </p>
          )}
        </div>
      ) : contactos.length === 0 ? (
        <EmptyState
          title="Todavía no hay contactos"
          description="Agrega a la persona con la que se habla en este cliente."
        />
      ) : (
        <TablaCliente
          columnas={puedeEditar ? ["Contacto", "Teléfono y correo", ""] : ["Contacto", "Teléfono y correo"]}
          items={contactosOrdenados}
          porPagina={8}
          placeholder="Buscar contacto"
          textoBusqueda={(contacto) => [nombreContacto(contacto), contacto.cargo, contacto.area, contacto.telefono, contacto.correo, contacto.direccion].filter(Boolean).join(" ")}
          vacio={null}
          fila={(contacto) => (
            <>
              <td className={CELDA}>
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {nombreContacto(contacto) || "Contacto sin nombre"}
                  {contacto.es_principal && contacto.activo && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400"><Star className="h-3 w-3 fill-current" />Principal</span>
                  )}
                  {!contacto.activo && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">Inactivo</span>}
                </p>
                {(contacto.cargo || contacto.area) && <p className="mt-0.5 text-xs text-muted-foreground">{[contacto.cargo, contacto.area].filter(Boolean).join(" · ")}</p>}
              </td>
              <td className={CELDA}>
                {contacto.telefono && <a href={`tel:${contacto.telefono}`} className="block w-fit whitespace-nowrap hover:text-primary hover:underline">{contacto.telefono}</a>}
                {contacto.correo && <a href={`mailto:${contacto.correo}`} className="mt-0.5 block w-fit break-all text-xs text-muted-foreground hover:text-primary hover:underline">{contacto.correo}</a>}
                {contacto.direccion && <p className="mt-0.5 text-xs text-muted-foreground">{contacto.direccion}</p>}
                {!contacto.telefono && !contacto.correo && !contacto.direccion && "—"}
              </td>
              {puedeEditar && <td className={`${CELDA} whitespace-nowrap text-right`}>
                <BotonFila titulo="Editar contacto" onClick={() => abrirEdicion(contacto)}><Pencil className="h-4 w-4" /></BotonFila>
                {contacto.activo
                  ? <BotonFila titulo="Desactivar contacto" peligro onClick={() => setContactoDesactivar(contacto)} disabled={desactivarContacto.isPending}><Trash2 className="h-4 w-4" /></BotonFila>
                  : <BotonFila titulo="Reactivar contacto" onClick={() => actualizarContacto.mutate({ id: contacto.id, data: { activo: true } })} disabled={actualizarContacto.isPending}><RotateCcw className="h-4 w-4" /></BotonFila>}
              </td>}
            </>
          )}
        />
      )}

      {mostrarFormulario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between border-b border-border px-6 py-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><UserPlus className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">Personas vinculadas</p>
                  <h3 className="mt-1 font-semibold text-foreground">
                    {contactoEditar ? "Editar contacto" : "Nuevo contacto"}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">Cómo comunicarse y qué función cumple.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarFormulario}
                className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label="Cerrar formulario"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={guardarContacto} className="space-y-5 p-6">
              {errorFormulario && (
                <div className="sticky top-0 z-10 -mx-6 bg-card px-6 py-2">
                  <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {errorFormulario}
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-border bg-secondary/20 p-4">
                <p className="mb-4 text-sm font-semibold text-foreground">Información de la persona</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <CampoContacto
                    label="Nombres *"
                    value={formulario.nombres}
                    onChange={(value) => cambiarCampo("nombres", value)}
                    required
                  />
                  <CampoContacto
                    label="Apellido paterno"
                    value={formulario.apellido_paterno}
                    onChange={(value) => cambiarCampo("apellido_paterno", value)}
                  />
                  <CampoContacto
                    label="Apellido materno"
                    value={formulario.apellido_materno}
                    onChange={(value) => cambiarCampo("apellido_materno", value)}
                  />
                  <CampoContacto
                    label="Cargo/Parentesco"
                    value={formulario.cargo}
                    onChange={(value) => cambiarCampo("cargo", value)}
                  />
                  <CampoContacto
                    label="Área"
                    value={formulario.area}
                    onChange={(value) => cambiarCampo("area", value)}
                  />
                  <CampoTelefono
                    etiqueta="Teléfono"
                    original={contactoEditar?.telefono}
                    value={formulario.telefono}
                    onChange={(value) => cambiarCampo("telefono", value)}
                    claseEtiqueta={etiquetaContacto}
                    claseControl={controlContacto}
                  />
                  <CampoCorreo
                    etiqueta="Correo electrónico"
                    original={contactoEditar?.correo}
                    value={formulario.correo}
                    onChange={(value) => cambiarCampo("correo", value)}
                    claseEtiqueta={etiquetaContacto}
                    claseControl={controlContacto}
                  />
                  <CampoContacto
                    label="Dirección"
                    value={formulario.direccion}
                    onChange={(value) => cambiarCampo("direccion", value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={formulario.es_principal}
                    onChange={(event) =>
                      cambiarCampo("es_principal", event.target.checked)
                    }
                    className="h-4 w-4 rounded border-border accent-primary"
                  />
                  Contacto principal
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-sm text-foreground">
                  <input type="checkbox" checked={formulario.activo} onChange={(event) => cambiarCampo("activo", event.target.checked)} className="h-4 w-4 rounded border-border accent-primary" />
                  Persona activa
                </label>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                  className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {guardando
                    ? "Guardando..."
                    : contactoEditar
                      ? "Guardar cambios"
                      : "Registrar contacto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {contactoDesactivar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <h3 className="font-semibold text-foreground">
              Desactivar contacto
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              ¿Deseas desactivar a{" "}
              <strong>{nombreContacto(contactoDesactivar)}</strong>? El contacto
              dejará de aparecer en la lista activa.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setContactoDesactivar(null)}
                disabled={desactivarContacto.isPending}
                className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarDesactivacion}
                disabled={desactivarContacto.isPending}
                className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-white hover:bg-destructive/90 disabled:opacity-50"
              >
                {desactivarContacto.isPending ? "Desactivando..." : "Desactivar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

const etiquetaContacto = "mb-1.5 block text-sm font-medium text-foreground";
const controlContacto = "w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

function CampoContacto({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className={etiquetaContacto}>
        {label}
      </span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        className={controlContacto}
      />
    </label>
  );
}

/* ============================================================
   COMPONENTES AUXILIARES
============================================================ */


function Panel({ titulo, enlace, onEnlace, children }: {
  titulo: string;
  enlace: string;
  onEnlace: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <h2 className="text-sm font-semibold text-foreground">{titulo}</h2>
        <button type="button" onClick={onEnlace} className="text-xs font-medium text-primary hover:underline">{enlace}</button>
      </div>
      {children}
    </section>
  );
}

const Vacio = ({ children }: { children: ReactNode }) => (
  <p className="px-5 py-8 text-center text-sm text-muted-foreground">{children}</p>
);

function TabButton({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative px-5 py-3.5 text-sm font-medium transition-colors ${active
        ? "text-primary"
        : "text-muted-foreground hover:text-foreground"
        }`}
    >
      <span className="flex items-center gap-2">
        {children}

        {typeof count === "number" && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${active
              ? "bg-primary/10 text-primary"
              : "bg-secondary text-muted-foreground"
              }`}
          >
            {count}
          </span>
        )}
      </span>

      {active && (
        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
      )}
    </button>
  );
}


function NextActivityCard({
  actividad,
}: {
  actividad: ActividadComercial;
}) {
  const atrasada = new Date(actividad.fecha_programada).getTime() < Date.now();

  return (
    <div className="rounded-lg border border-border bg-secondary/30 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {iconoActividad(actividad.tipo)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              {getActividadTipoLabel(actividad.tipo)}
            </span>

            <EstadoActividadBadge
              estado={actividad.estado}
            />
          </div>

          <p className="mt-1 text-sm text-foreground">
            {actividad.descripcion || "Sin descripción"}
          </p>

          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5" />
            {formatDateTime(actividad.fecha_programada)}
            {atrasada && <span className="font-medium text-destructive">Atrasada</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function ActivityRow({
  actividad,
  last,
  puedeGestionar,
  onEdit,
  onCancelada,
  onRegistrarComunicacion,
}: {
  actividad: ActividadComercial;
  last: boolean;
  puedeGestionar: boolean;
  onEdit: () => void;
  onCancelada: (actividad: ActividadComercial) => void;
  onRegistrarComunicacion: () => void;
}) {
  const pendiente = actividad.estado !== "completada" && actividad.estado !== "cancelada";
  const atrasada = pendiente && new Date(actividad.fecha_programada) < new Date();
  return (
    <div className={`flex gap-3 py-4 pl-5 pr-3 ${last ? "" : "border-b border-border"}`}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {iconoActividad(actividad.tipo)}
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium text-foreground">{getActividadTipoLabel(actividad.tipo)}</p>
        <p className="mt-0.5 break-words text-muted-foreground">{actividad.descripcion || "Sin descripción"}</p>
        {/* Una sola fecha: cuándo toca o cuándo se hizo. */}
        <p className={`mt-1.5 text-xs font-medium ${atrasada ? "text-destructive" : "text-foreground"}`}>
          {pendiente
            ? `${atrasada ? "Atrasada: era para el" : "Para el"} ${formatDateTime(actividad.fecha_programada)}`
            : actividad.estado === "cancelada"
              ? `Cancelada: era para el ${formatDateTime(actividad.fecha_programada)}`
              : `Completada el ${formatDateTime(actividad.fecha_completada ?? actividad.fecha_programada)}`}
        </p>
        {actividad.resultado && <p className="mt-1 break-words text-xs text-muted-foreground">Resultado: {actividad.resultado}</p>}
      </div>
      {puedeGestionar && <ActividadMenu
        actividad={actividad}
        onEdit={onEdit}
        onCancelada={onCancelada}
        onRegistrarComunicacion={onRegistrarComunicacion}
      />}
    </div>
  );
}

function SolicitudRow({
  solicitud,
  last,
}: {
  solicitud: SolicitudComercial;
  last: boolean;
}) {
  return (
    <div
      className={`flex gap-4 px-6 py-4 transition-colors hover:bg-secondary/40 ${!last ? "border-b border-border" : ""
        }`}
    >
      {/* Icono */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <ClipboardList className="h-4 w-4" />
      </div>

      {/* Información de la solicitud */}
      <Link
        to={`/requerimientos/${solicitud.id}`}
        className="min-w-0 flex-1"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">
              Oferta #{solicitud.id}
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              {solicitud.descripcion || "Sin descripción"}
            </p>
          </div>

          {!solicitud.cierre && <EstadoSolicitudBadge estado={solicitud.estado} />}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            {formatDate(solicitud.fecha)}
          </span>

          {solicitud.cantidad_unidades && (
            <span>
              {formatNumber(solicitud.cantidad_unidades)} unidades
            </span>
          )}

          {solicitud.cantidad_kg && (
            <span>
              {formatNumber(solicitud.cantidad_kg)} kg
            </span>
          )}

          {solicitud.fecha_entrega && (
            <span>
              Entrega: {formatDate(solicitud.fecha_entrega)}
            </span>
          )}
        </div>
      </Link>

      {solicitud.cierre && (
        <div className="shrink-0"><MotivoCierre cierre={solicitud.cierre} oferta={`Oferta #${solicitud.id}`} solicitudId={solicitud.id} /></div>
      )}
    </div>
  );
}

const montoPedido = (pedido: Pedido) =>
  `${pedido.moneda === "USD" ? "USD" : "Bs"} ${Number(pedido.subtotal).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function PedidoRow({
  pedido,
  last,
}: {
  pedido: Pedido;
  last: boolean;
}) {
  return (
    <Link
      to={`/pedido?pedido=${pedido.id}`}
      className={`flex gap-4 px-6 py-4 transition-colors hover:bg-secondary/40 ${!last ? "border-b border-border" : ""
        }`}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <ShoppingCart className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">
              {pedido.numero}
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              {formatDate(pedido.fecha_pedido)} · {montoPedido(pedido)}
            </p>
          </div>

          <EstadoPedidoBadge estado={pedido.estado} />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {pedido.fecha_entrega_comprometida && (
            <span>
              Entrega comprometida:{" "}
              {formatDate(pedido.fecha_entrega_comprometida)}
            </span>
          )}

          {pedido.observaciones && (
            <span className="truncate">
              {pedido.observaciones}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

function BotonFila({ titulo, onClick, disabled, peligro = false, children }: {
  titulo: string;
  onClick: () => void;
  disabled?: boolean;
  peligro?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" title={titulo} aria-label={titulo} onClick={onClick} disabled={disabled} className={`rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary disabled:opacity-50 ${peligro ? "hover:text-destructive" : "hover:text-foreground"}`}>
      {children}
    </button>
  );
}

function PedidosCliente({ clienteId }: { clienteId: number }) {
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState("");
  const [texto, setTexto] = useState("");
  const [busqueda, setBusqueda] = useState("");
  // Espera a que se termine de escribir antes de consultar.
  useEffect(() => {
    const espera = window.setTimeout(() => { setBusqueda(texto.trim()); setPagina(1); }, 300);
    return () => window.clearTimeout(espera);
  }, [texto]);
  const { data, isLoading, isError } = usePedidos(filtroPedidos(clienteId, pagina, busqueda, estado));

  return (
    <section className="rounded-xl border border-border bg-card">
      {isError ? <p role="alert" className="px-6 py-8 text-sm text-destructive">No se pudieron cargar los pedidos.</p> : (
        <TablaCliente
          columnas={["Pedido", "Fecha", "Oferta", "Entrega comprometida", "Total", "Estado"]}
          items={data?.results ?? []}
          cargando={isLoading}
          porPagina={PEDIDOS_POR_PAGINA}
          placeholder="Buscar por número de pedido"
          servidor={{ total: data?.count ?? 0, pagina, onPagina: setPagina, busqueda: texto, onBusqueda: setTexto, filtrado: busqueda !== "" || estado !== "" }}
          filtros={(
            <select value={estado} onChange={(event) => { setEstado(event.target.value); setPagina(1); }} aria-label="Estado del pedido" className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
              <option value="">Todos los estados</option>
              <option value="borrador">{getPedidoEstadoLabel("borrador")}</option>
              <option value="confirmado">{getPedidoEstadoLabel("confirmado")}</option>
              <option value="pendiente_homologacion">{getPedidoEstadoLabel("pendiente_homologacion")}</option>
              <option value="habilitado_produccion">{getPedidoEstadoLabel("habilitado_produccion")}</option>
              <option value="en_produccion">{getPedidoEstadoLabel("en_produccion")}</option>
              <option value="finalizado">{getPedidoEstadoLabel("finalizado")}</option>
              <option value="cancelado">{getPedidoEstadoLabel("cancelado")}</option>
            </select>
          )}
          vacio={<EmptyState title="Todavía no hay pedidos" description="Los pedidos aparecen aquí cuando el cliente acepta una oferta." />}
          fila={(pedido) => (
            <>
              <td className={`${CELDA} whitespace-nowrap`}><Link to={`/pedido?pedido=${pedido.id}`} className="font-medium text-primary hover:underline">{pedido.numero}</Link></td>
              <td className={`${CELDA} whitespace-nowrap text-muted-foreground`}>{formatDate(pedido.fecha_pedido)}</td>
              <td className={`${CELDA} whitespace-nowrap text-muted-foreground`}>{pedido.cotizacion_numero || "—"}</td>
              <td className={`${CELDA} whitespace-nowrap text-muted-foreground`}>{pedido.fecha_entrega_comprometida ? formatDate(pedido.fecha_entrega_comprometida) : "—"}</td>
              <td className={`${CELDA} whitespace-nowrap font-medium tabular-nums`}>{montoPedido(pedido)}</td>
              <td className={CELDA}><EstadoPedidoBadge estado={pedido.estado} /></td>
            </>
          )}
        />
      )}
    </section>
  );
}

function EstadoActividadBadge({
  estado,
}: {
  estado: ActividadComercial["estado"];
}) {
  const styles =
    estado === "completada"
      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      : estado === "cancelada"
        ? "bg-red-500/10 text-red-600 dark:text-red-400"
        : estado === "en_proceso"
          ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
          : "bg-amber-500/10 text-amber-600 dark:text-amber-400";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}
    >
      {getActividadEstadoLabel(estado)}
    </span>
  );
}

function EstadoSolicitudBadge({
  estado,
}: {
  estado: SolicitudComercial["estado"];
}) {
  const styles =
    estado === "rechazada"
      ? "bg-red-500/10 text-red-600 dark:text-red-400"
      : estado === "en_negociacion"
        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
        : estado === "aprobada" || estado === "confirmada"
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "bg-primary/10 text-primary";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}
    >
      {getSolicitudEstadoLabel(estado)}
    </span>
  );
}

function EstadoPedidoBadge({
  estado,
}: {
  estado: Pedido["estado"];
}) {
  const styles =
    estado === "finalizado"
      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      : estado === "cancelado"
        ? "bg-red-500/10 text-red-600 dark:text-red-400"
        : "bg-primary/10 text-primary";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}
    >
      {getPedidoEstadoLabel(estado)}
    </span>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="px-6 py-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <CheckCircle2 className="h-5 w-5" />
      </div>

      <p className="mt-3 text-sm font-medium text-foreground">
        {title}
      </p>

      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function LoadingMessage() {
  return (
    <div className="px-6 py-10 text-center">
      <p className="text-sm text-muted-foreground">
        Cargando información...
      </p>
    </div>
  );
}

/* ============================================================
   HELPERS
============================================================ */





const iconoActividad = (tipo: ActividadComercial["tipo"]) => {
  const Icono = getActividadIcon(tipo);
  return <Icono className="h-4 w-4" />;
};


function getActividadEstadoLabel(
  estado: ActividadComercial["estado"],
): string {
  switch (estado) {
    case "pendiente":
      return "Pendiente";

    case "en_proceso":
      return "En proceso";

    case "completada":
      return "Completada";

    case "cancelada":
      return "Cancelada";

    default:
      return estado;
  }
}






export default DetallesCliente;
