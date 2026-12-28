import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FileText, FolderOpen, History, MessageSquarePlus, Plus, SlidersHorizontal, X } from "lucide-react";

import {
  useCuentasComerciales,
  useCotizaciones,
  useCotizacionesVersiones,
  useDashboardComercial,
  useEjecutivosComerciales,
  useNegociaciones,
  useSolicitudesComerciales,
} from "../comercial.hooks";
import { cotizacionesVersionesApi } from "../comercial.api";

import type {
  Cotizacion,
  CotizacionVersion,
  SolicitudComercial,
} from "../comercial.types";
import type { ApiQueryParams } from "@/api/api.types";
import { getClientName, getSolicitudEstadoLabel } from "../utils/comercial.formatters";
import MotivoCierre from "../components/ofertas/MotivoCierre";
import ResumenOfertas from "../components/ofertas/ResumenOfertas";
import MenuAcciones, { Opcion } from "../components/MenuAcciones";
import TablaCliente from "../components/TablaCliente";
import VentanaActividad from "../components/actividades/VentanaActividad";
import { resumenDe, urgente } from "../negociacion.model";
import Toast from "@/components/ui/Toast";
import { fechaIso, textoPlazoEntrega } from "../utils/entrega";
import { dinero } from "../utils/peso";

const COTIZACIONES_VACIAS: Cotizacion[] = [];
const VERSIONES_VACIAS: CotizacionVersion[] = [];
const DEPARTAMENTOS = [
  ["LP", "La Paz"], ["CB", "Cochabamba"], ["SC", "Santa Cruz"],
  ["OR", "Oruro"], ["PT", "Potosí"], ["CH", "Chuquisaca"],
  ["TJ", "Tarija"], ["BN", "Beni"], ["PD", "Pando"],
] as const;
const FILTROS_VACIOS = {
  desde: "", hasta: "", ejecutivo: "", departamento: "",
  minimo_bs: "", maximo_bs: "",
};

type FiltrosRequerimientos = typeof FILTROS_VACIOS;

export default function RequerimientosListPage() {
  const navigate = useNavigate();
  // La pestaña va en la dirección: al volver de una oferta se conserva.
  const [parametros, setParametros] = useSearchParams();
  const [filtrando, setFiltrando] = useState(false);
  const [errorPdf, setErrorPdf] = useState(false);
  const [filtros, setFiltros] = useState<FiltrosRequerimientos>(FILTROS_VACIOS);
  const [filtrosAplicados, setFiltrosAplicados] = useState<ApiQueryParams | undefined>();
  const [errorFiltros, setErrorFiltros] = useState("");

  const {
    data,
    isLoading,
    isError,
    error,
  } = useSolicitudesComerciales(filtrosAplicados);

  const { data: cuentas = [], isLoading: cargandoCuentas, isError: errorCuentas } =
    useCuentasComerciales();
  const { data: ejecutivos = [] } = useEjecutivosComerciales();
  // Los mismos datos de Mi agenda; si no cargan, la lista solo pierde el «qué sigue».
  const { data: negociaciones } = useNegociaciones();
  const { data: cotizacionesData, isLoading: cargandoCotizaciones, isError: errorCotizaciones } = useCotizaciones();
  const { data: versionesData, isLoading: cargandoVersiones, isError: errorVersiones } = useCotizacionesVersiones();
  const cargando = isLoading || cargandoCuentas || cargandoCotizaciones || cargandoVersiones;
  const datosIncompletos = [
    errorCuentas && "los clientes",
    (errorCotizaciones || errorVersiones) && "los importes y versiones de las ofertas",
  ].filter(Boolean).join(" ni ");
  const cotizaciones = cotizacionesData?.results ?? COTIZACIONES_VACIAS;
  const versiones = versionesData?.results ?? VERSIONES_VACIAS;

  const actualizarFiltro = (campo: keyof FiltrosRequerimientos, valor: string) => {
    setFiltros(actuales => ({ ...actuales, [campo]: valor }));
    setErrorFiltros("");
  };

  const aplicarFiltros = () => {
    const minimo = filtros.minimo_bs ? Number(filtros.minimo_bs) : undefined;
    const maximo = filtros.maximo_bs ? Number(filtros.maximo_bs) : undefined;
    if ((minimo !== undefined && (!Number.isFinite(minimo) || minimo < 0)) ||
      (maximo !== undefined && (!Number.isFinite(maximo) || maximo < 0))) {
      setErrorFiltros("Ingresa montos válidos iguales o mayores a cero.");
      return;
    }
    if (minimo !== undefined && maximo !== undefined && minimo > maximo) {
      setErrorFiltros("El máximo debe ser igual o mayor que el mínimo.");
      return;
    }
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      setErrorFiltros("La fecha inicial debe ser anterior o igual a la fecha final.");
      return;
    }
    aplicar(filtros);
    setFiltrando(false);
  };
  const aplicar = (valores: FiltrosRequerimientos) => {
    const params = Object.fromEntries(
      Object.entries(valores).filter(([, valor]) => valor !== ""),
    ) as ApiQueryParams;
    setFiltros(valores);
    setErrorFiltros("");
    setFiltrosAplicados(Object.keys(params).length ? params : undefined);
  };
  /** La ventana parte siempre de lo que está aplicado. */
  const abrirFiltros = () => {
    setFiltros({ ...FILTROS_VACIOS, ...filtrosAplicados });
    setErrorFiltros("");
    setFiltrando(true);
  };
  const cerrarFiltros = () => { setFiltros({ ...FILTROS_VACIOS, ...filtrosAplicados }); setFiltrando(false); };

  // Más recientes primero
  const requerimientos = useMemo(() => {
    return [...(data ?? [])].sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime(),
    );
  }, [data]);

  const solicitudesConfirmadasIds = useMemo(
    () => requerimientos
      .filter((solicitud) => solicitud.estado === "confirmada")
      .map((solicitud) => solicitud.id)
      .join(","),
    [requerimientos],
  );
  const { data: resumenAceptadas, isLoading: cargandoImportesAceptados } = useDashboardComercial(
    { estado: "aceptada", solicitud_ids: solicitudesConfirmadasIds },
    Boolean(solicitudesConfirmadasIds),
  );

  const ofertas = useMemo(() => requerimientos.map((requerimiento) => {
    const oferta = cotizaciones.find((item) => item.solicitud_comercial === requerimiento.id);
    const versionesOferta = oferta
      ? versiones
        .filter((item) => item.cotizacion === oferta.id)
        .sort((a, b) => b.version - a.version)
      : [];
    const versionAceptada = versionesOferta.find((item) => item.estado === "aceptada");
    // Una oferta confirmada vale lo que aceptó el cliente, aunque después se
    // haya preparado otro borrador.
    const version = requerimiento.estado === "confirmada" && versionAceptada
      ? versionAceptada
      : versionesOferta[0];
    return {
      id: requerimiento.id, requerimiento, oferta, version, versionAceptada,
      estado: obtenerEstadoOferta(requerimiento),
      cuenta: cuentas.find((item) => item.id === requerimiento.cuenta_comercial),
      negociacion: negociaciones?.find((item) => item.id === oferta?.id),
    };
  }), [requerimientos, cotizaciones, versiones, cuentas, negociaciones]);

  const summary = useMemo(() => {
    const items = ofertas.filter((item) => item.estado.codigo !== null);
    return ESTADOS_OFERTA.map((estado) => {
      const coincidencias = items.filter((item) => item.estado.codigo === estado.codigo);
      const importesPorMoneda = coincidencias.reduce<Record<string, number>>((totales, item) => {
        const moneda = item.version?.moneda ?? "BOB";
        const monto = Number(item.version?.precio_total ?? 0);
        totales[moneda] = (totales[moneda] ?? 0) + monto;
        return totales;
      }, {});
      const importesAceptados = estado.codigo === "confirmada"
        ? Object.entries(resumenAceptadas?.importes_aceptados ?? {})
          .filter(([, total]) => Number(total) !== 0)
          .map(([moneda, total]) => {
            const etiquetaMoneda = moneda === "BOB" ? "Bs" : moneda;
            return `${etiquetaMoneda} ${Number(total).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
          })
        : [];
      const detalleImportes = estado.codigo === "confirmada"
        ? cargandoImportesAceptados
          ? "Cargando importes aceptados…"
          : importesAceptados.join(" · ") || (coincidencias.length ? "Sin aceptación verificable" : "Sin importe")
        : textoImportes(importesPorMoneda);
      return {
        ...estado,
        label: estado.codigo === "cerrada" ? "Sin respuesta" : estado.label,
        importes: importesPorMoneda,
        cantidad: coincidencias.length,
        detalle: detalleImportes,
      };
    });
  }, [ofertas, resumenAceptadas, cargandoImportesAceptados]);

  const otras = ofertas.filter((item) => item.estado.codigo === null).length;
  const enCurso = summary.filter((item) => EN_CURSO.has(item.codigo));
  const cerradas = [
    ...summary.filter((item) => !EN_CURSO.has(item.codigo)),
    ...(otras ? [{ codigo: "otras", label: "Otras", className: "bg-slate-100 text-slate-700", cantidad: otras, detalle: "Convertidas o canceladas" }] : []),
  ];
  const importeEnCurso = textoImportes(enCurso.flatMap((item) => Object.entries(item.importes)).reduce<Record<string, number>>(
    (totales, [moneda, monto]) => ({ ...totales, [moneda]: (totales[moneda] ?? 0) + monto }), {},
  ));
  const pestañas = [{ codigo: "", label: "Todas" }, ...enCurso, ...cerradas];
  const pestaña = pestañas.find((item) => item.codigo === (parametros.get("estado") ?? "")) ?? pestañas[0];
  const visibles = ofertas.filter((item) => pestaña.codigo === "" || (item.estado.codigo ?? "otras") === pestaña.codigo);
  const elegirPestaña = (codigo: string) => {
    const siguientes = new URLSearchParams(parametros);
    if (codigo) siguientes.set("estado", codigo); else siguientes.delete("estado");
    setParametros(siguientes, { replace: true });
  };

  const nombreEjecutivo = (id: unknown) => {
    const ejecutivo = ejecutivos.find((item) => String(item.id) === String(id));
    return ejecutivo ? `${ejecutivo.first_name} ${ejecutivo.last_name}`.trim() || ejecutivo.username : "";
  };
  const describirFiltro: Record<keyof FiltrosRequerimientos, (valor: string) => string> = {
    desde: (valor) => `Desde ${formatearFecha(valor)}`,
    hasta: (valor) => `Hasta ${formatearFecha(valor)}`,
    ejecutivo: (valor) => `Ejecutivo: ${nombreEjecutivo(valor) || valor}`,
    departamento: (valor) => `Departamento: ${DEPARTAMENTOS.find(([codigo]) => codigo === valor)?.[1] ?? valor}`,
    minimo_bs: (valor) => `Desde Bs ${valor}`,
    maximo_bs: (valor) => `Hasta Bs ${valor}`,
  };
  const activos = Object.entries(filtrosAplicados ?? {}) as [keyof FiltrosRequerimientos, string][];
  const quitarFiltro = (campo: keyof FiltrosRequerimientos) => aplicar({ ...FILTROS_VACIOS, ...filtrosAplicados, [campo]: "" });

  const abrirPdf = (versionId: number) => {
    void cotizacionesVersionesApi
      .pdf(versionId)
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener,noreferrer");
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      })
      .catch(() => setErrorPdf(true));
  };
  const ahora = new Date();
  const barraFiltros = <>
      <button type="button" onClick={abrirFiltros} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary">
        <SlidersHorizontal className="h-4 w-4" />Filtros{activos.length > 0 && <span className="rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground">{activos.length}</span>}
      </button>
      {activos.map(([campo, valor]) => (
        <button key={campo} type="button" onClick={() => quitarFiltro(campo)} aria-label={`Quitar filtro ${describirFiltro[campo](String(valor))}`} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-foreground hover:bg-secondary/70">
          {describirFiltro[campo](String(valor))}<X className="h-3 w-3" />
        </button>
      ))}
      {activos.length > 1 && <button type="button" onClick={() => aplicar(FILTROS_VACIOS)} className="text-xs font-medium text-primary hover:underline">Quitar todos</button>}
    </>;
  const verTodas = pestaña.codigo && ofertas.length > 0 && <button type="button" onClick={() => elegirPestaña("")} className="font-medium text-primary hover:underline">Ver todas</button>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Ofertas comerciales</h1>
          <p className="mt-1 text-sm text-muted-foreground">Haz clic en una oferta para abrirla.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={pestaña.codigo === ""}
            onClick={() => elegirPestaña("")}
            className={`inline-flex items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors ${pestaña.codigo === "" ? "border-primary bg-primary/5 text-primary" : "border-border bg-card text-foreground hover:bg-secondary"}`}
          >
            Todas <span className="font-bold tabular-nums">{cargando ? "–" : ofertas.length}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/requerimientos/")}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Nueva oferta
          </button>
        </div>
      </div>

      <ResumenOfertas enCurso={enCurso} importeEnCurso={importeEnCurso} cerradas={cerradas} elegido={pestaña.codigo} cargando={cargando} onElegir={elegirPestaña} />

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {datosIncompletos && !cargando && (
          <p role="alert" className="border-b border-border bg-destructive/10 px-5 py-3 text-sm text-destructive">
            No se pudieron cargar {datosIncompletos}. Los datos de esta lista están incompletos; actualiza la página.
          </p>
        )}

        {isError ? (
          <div role="alert" className="px-5 py-10 text-center text-sm text-destructive">
            No se pudieron cargar las ofertas.
            {error instanceof Error && <span className="mt-1 block">{error.message}</span>}
          </div>
        ) : (
          <TablaCliente
            columnas={["Oferta", "Cliente", "Estado y qué sigue", "Entrega", "Importe", ""]}
            items={visibles}
            cargando={cargando}
            grupo={`${pestaña.codigo}|${JSON.stringify(filtrosAplicados ?? {})}`}
            placeholder="Buscar cliente, NIT, CI o número de oferta"
            textoBusqueda={({ requerimiento, oferta, cuenta }) => [
              cuenta?.nombre_comercial, cuenta?.razon_social, cuenta?.alias, cuenta?.nombres, cuenta?.apellido_paterno,
              cuenta?.apellido_materno, cuenta?.numero_documento, oferta?.numero, numeroVisible(requerimiento, oferta),
            ].filter(Boolean).join(" ")}
            onFila={({ requerimiento }) => navigate(`/requerimientos/${requerimiento.id}`)}
            // Con filtros puestos la barra sigue a la vista, para poder quitarlos.
            vacio={<>
              {activos.length > 0 && <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">{barraFiltros}</div>}
              <SinOfertas texto={activos.length ? "Ninguna oferta coincide con los filtros." : pestaña.codigo ? `No hay ofertas en «${pestaña.label}».` : "Todavía no hay ofertas."}>{verTodas}</SinOfertas>
            </>}
            sinResultados={<SinOfertas texto={pestaña.codigo ? `No hay ofertas que coincidan en «${pestaña.label}».` : "No hay ofertas que coincidan."}>{verTodas}</SinOfertas>}
            filtros={barraFiltros}
            fila={({ requerimiento, oferta, version, versionAceptada, estado, cuenta, negociacion }) => {
              const numero = numeroVisible(requerimiento, oferta);
              const cliente = cuenta ? getClientName(cuenta) : "Cliente no disponible";
              const alias = cuenta?.alias || cuenta?.nombre_comercial;
              const detalleCliente = [
                alias && alias !== cliente && alias,
                requerimiento.codigo_cliente != null && `Código ${requerimiento.codigo_cliente}`,
                negociacion && !negociacion.mia && negociacion.ejecutivo && `Ejecutivo: ${negociacion.ejecutivo}`,
              ].filter(Boolean).join(" · ");
              const fechaEntrega = version?.fecha_entrega_comprometida ?? requerimiento.fecha_entrega;
              const plazo = textoPlazoEntrega(version);
              const detalle = `/requerimientos/${requerimiento.id}`;
              const enCurso = negociacion && negociacion.turno !== "terminada" && !["confirmada", "rechazada", "cerrada"].includes(estado.codigo ?? "");
              return <>
                <td className="whitespace-nowrap px-4 py-3">
                  <Link to={detalle} className="font-semibold text-primary hover:underline">{numero}</Link>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{formatearFecha(fechaIso(new Date(requerimiento.fecha)))}{version && ` · V${version.version}`}</span>
                </td>
                <td className="min-w-44 px-4 py-3">
                  <span className="block font-medium text-foreground">{cliente}</span>
                  {detalleCliente && <span className="mt-0.5 block text-xs text-muted-foreground">{detalleCliente}</span>}
                </td>
                <td className="px-4 py-3">
                  {requerimiento.cierre
                    ? <MotivoCierre cierre={requerimiento.cierre} oferta={numero} solicitudId={requerimiento.id} />
                    : <EstadoOferta estado={estado} />}
                  {enCurso && (
                    <span className={`mt-1 block text-xs ${urgente(negociacion, ahora) ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                      {resumenDe(negociacion, ahora)}{urgente(negociacion, ahora) && " · se cierra pronto"}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {formatearFecha(fechaEntrega)}
                  <span className="mt-0.5 block text-xs text-muted-foreground">{[fechaEntrega && version?.estado !== "aceptada" && "Estimada", plazo !== "—" && plazo].filter(Boolean).join(" · ")}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold">
                  {version ? `${version.moneda === "BOB" ? "Bs" : version.moneda} ${dinero(Number(version.precio_total))}` : "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => navigate(`${detalle}${version ? `?tab=seguimiento&version=${version.id}&actividad=true` : "?actividad=true"}`)}
                      title="Registrar una llamada, visita o recordatorio"
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-border px-2.5 py-2 text-xs font-medium text-foreground hover:bg-secondary"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />Seguimiento
                    </button>
                    <MenuAcciones etiqueta={`Más acciones para ${numero}`} alto={140}>
                      {(elegir) => <>
                        <Opcion icono={<FolderOpen />} onClick={elegir(() => navigate(detalle))}>Abrir oferta</Opcion>
                        <Opcion icono={<History />} onClick={elegir(() => navigate(`${detalle}${version ? `?tab=versiones&version=${version.id}` : ""}`))}>Ver versiones</Opcion>
                        <Opcion icono={<FileText />} disabled={!versionAceptada} onClick={elegir(() => versionAceptada && abrirPdf(versionAceptada.id))}>{versionAceptada ? "PDF de la versión aceptada" : "PDF: aún no hay versión aceptada"}</Opcion>
                      </>}
                    </MenuAcciones>
                  </div>
                </td>
              </>;
            }}
          />
        )}
      </section>

      {filtrando && (
        <VentanaActividad titulo="Filtrar ofertas" descripcion="Completa solo lo que necesites." guardar="Aplicar filtros" guardando={false} error={errorFiltros} onClose={cerrarFiltros} onSubmit={aplicarFiltros}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FilterField label="Registrada desde">
              <input type="date" value={filtros.desde} onChange={e => actualizarFiltro("desde", e.target.value)} className={filterControlClass} />
            </FilterField>
            <FilterField label="Registrada hasta">
              <input type="date" value={filtros.hasta} onChange={e => actualizarFiltro("hasta", e.target.value)} className={filterControlClass} />
            </FilterField>
            <FilterField label="Importe desde (Bs)">
              <input type="number" min="0" step="0.01" value={filtros.minimo_bs} onChange={e => actualizarFiltro("minimo_bs", e.target.value)} className={filterControlClass} />
            </FilterField>
            <FilterField label="Importe hasta (Bs)">
              <input type="number" min="0" step="0.01" value={filtros.maximo_bs} onChange={e => actualizarFiltro("maximo_bs", e.target.value)} className={filterControlClass} />
            </FilterField>
            <FilterField label="Ejecutivo">
              <select value={filtros.ejecutivo} onChange={e => actualizarFiltro("ejecutivo", e.target.value)} className={filterControlClass}>
                <option value="">Todos</option>
                {ejecutivos.map(ejecutivo => <option key={ejecutivo.id} value={ejecutivo.id}>{nombreEjecutivo(ejecutivo.id)}</option>)}
              </select>
            </FilterField>
            <FilterField label="Departamento de entrega">
              <select value={filtros.departamento} onChange={e => actualizarFiltro("departamento", e.target.value)} className={filterControlClass}>
                <option value="">Todos</option>
                {DEPARTAMENTOS.map(([codigo, nombre]) => <option key={codigo} value={codigo}>{nombre}</option>)}
              </select>
            </FilterField>
          </div>
        </VentanaActividad>
      )}
      <Toast open={errorPdf} type="error" title="No se pudo abrir el PDF" description="Inténtalo nuevamente." onClose={() => setErrorPdf(false)} />
    </div>
  );
}

const filterControlClass = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary";

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const SinOfertas = ({ texto, children }: { texto: string; children?: ReactNode }) => <span className="flex flex-col items-center gap-2 px-5 py-6 text-center text-sm text-muted-foreground">{texto}{children}</span>;

/** Sin cotización todavía, se identifica por su solicitud. */
const numeroVisible = (requerimiento: SolicitudComercial, oferta?: Cotizacion) =>
  oferta?.numero || `REQ-${String(requerimiento.id).padStart(3, "0")}`;

/* ============================================================
   ESTADO
============================================================ */

type CodigoEstadoOferta = "recibida" | "negociacion" | "esperando" | "confirmada" | "rechazada" | "cerrada";
type EstadoOfertaCalculado = { codigo: CodigoEstadoOferta | null; label: string; className: string };

const ESTADOS_OFERTA: { codigo: CodigoEstadoOferta; label: string; className: string }[] = [
  { codigo: "recibida", label: "Recibidas", className: "bg-secondary text-secondary-foreground" },
  { codigo: "negociacion", label: "En negociación", className: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400" },
  { codigo: "esperando", label: "Esperando respuesta", className: "bg-blue-100 text-blue-800" },
  { codigo: "confirmada", label: "Confirmada", className: "bg-emerald-100 text-emerald-800" },
  { codigo: "rechazada", label: "Rechazada", className: "bg-rose-100 text-rose-800" },
  { codigo: "cerrada", label: "Cerrada sin respuesta", className: "bg-slate-100 text-slate-700" },
];

/** Las que todavía necesitan trabajo; las demás ya terminaron. */
const EN_CURSO = new Set<CodigoEstadoOferta>(["recibida", "negociacion", "esperando"]);

const textoImportes = (importes: Record<string, number>) => Object.entries(importes)
  .map(([moneda, total]) => `${moneda === "BOB" ? "Bs" : moneda} ${total.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
  .join(" · ") || "Sin importe";

function obtenerEstadoOferta(
  solicitud: SolicitudComercial,
): EstadoOfertaCalculado {
  const estadosPorSolicitud: Partial<Record<SolicitudComercial["estado"], CodigoEstadoOferta>> = {
    recibida: "recibida",
    en_viabilidad: "recibida",
    aprobada: "recibida",
    en_negociacion: "negociacion",
    esperando_respuesta: "esperando",
    confirmada: "confirmada",
    rechazada: "rechazada",
    cerrada_sin_respuesta: "cerrada",
  };
  const codigo = estadosPorSolicitud[solicitud.estado] ?? null;
  const estadoOferta = ESTADOS_OFERTA.find((item) => item.codigo === codigo);
  // La fila conserva el estado exacto; la tarjeta agrupa los iniciales.
  return estadoOferta && codigo !== "recibida" ? estadoOferta : {
    codigo,
    label: getSolicitudEstadoLabel(solicitud.estado),
    className: "bg-secondary text-secondary-foreground",
  };
}

function EstadoOferta({ estado }: { estado: EstadoOfertaCalculado }) {
  return <span className={`inline-flex w-fit rounded-full px-2.5 py-1.5 text-xs font-semibold ${estado.className}`}>{estado.label}</span>;
}

/* ============================================================
   FECHA
============================================================ */

function formatearFecha(
  fecha: string | null,
) {
  if (!fecha) return "—";

  const [year, month, day] =
    fecha.split("-");

  if (!year || !month || !day) {
    return fecha;
  }

  return `${day}/${month}/${year}`;
}
