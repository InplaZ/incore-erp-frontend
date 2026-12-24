/**
 * Lista de clientes (Contactos/CRM).
 *
 * El backend entrega todos los clientes en una sola consulta. Las vistas, la
 * búsqueda y las etapas se filtran aquí: así la tabla no parpadea al escribir y
 * los totales no cambian al elegir una etapa. Los filtros quedan en la dirección
 * de la página para no perderlos al volver de una ficha.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MapPin, MoreVertical, Plus, Search, UserRound, X } from "lucide-react";

import { useAuthStore } from "@/app/store/auth.store";
import ConfirmDialog from "@/components/feedback/ConfirmDialog";
import Toast from "@/components/ui/Toast";

import {
  buscarClientes,
  clientesDeVista,
  ETAPAS,
  filtrarEtapa,
  nombreEtapa,
  ordenarClientes,
  type FiltroEtapa,
  type OrdenClientes,
  type VistaClientes,
} from "../clientes.model";
import {
  useActivarCuentaComercial,
  useCuentasComerciales,
  useDesactivarCuentaComercial,
  useEjecutivosComerciales,
} from "../comercial.hooks";
import type { CuentaComercial, EtapaCRM } from "../comercial.types";
import NuevaCuentaComercialWizard from "../components/NuevaCuentaComercialWizard";
import { getClientName, getInitials } from "../utils/comercial.formatters";

const POR_PAGINA = 50;
const NOMBRE_VISTA: Record<VistaClientes, string> = {
  mis: "Mis clientes",
  todos: "Todos",
  sin_asignar: "Sin asignar",
  inactivos: "Inactivos",
};
// Texto normal con un punto de color: se lee igual en modo claro y oscuro.
const COLOR_ETAPA: Record<EtapaCRM, string> = {
  contacto: "bg-slate-500/15 before:bg-slate-400",
  lead: "bg-sky-500/15 before:bg-sky-500",
  oportunidad: "bg-amber-500/15 before:bg-amber-500",
  cliente: "bg-emerald-500/15 before:bg-emerald-500",
  "": "bg-secondary before:bg-muted-foreground",
};
const ETIQUETA_ETAPA =
  "inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium text-foreground before:h-1.5 before:w-1.5 before:rounded-full";
const COLUMNAS =
  "lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1.2fr)_minmax(0,.8fr)_minmax(0,.9fr)_2.5rem] xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,.8fr)_minmax(0,.9fr)_2.5rem]";

export default function ClientesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const usuarioId = useAuthStore((state) => state.user?.id);

  const { data, isLoading, isError, error, refetch } = useCuentasComerciales();
  const { data: ejecutivos = [], isLoading: cargandoEjecutivos } = useEjecutivosComerciales();
  const desactivar = useDesactivarCuentaComercial();
  const activar = useActivarCuentaComercial();

  const [creando, setCreando] = useState(false);
  const [porCambiar, setPorCambiar] = useState<CuentaComercial | null>(null);
  const [aviso, setAviso] = useState<{ type: "success" | "error"; title: string; description: string } | null>(null);
  const [limite, setLimite] = useState(POR_PAGINA);

  // Quien no es ejecutivo comercial no tiene clientes propios: empieza en «Todos».
  const esEjecutivo = ejecutivos.some((item) => item.id === usuarioId);
  const vistas: VistaClientes[] = esEjecutivo
    ? ["mis", "todos", "sin_asignar", "inactivos"]
    : ["todos", "sin_asignar", "inactivos"];
  const vista = vistas.find((item) => item === params.get("vista")) ?? vistas[0];
  const etapa = (params.get("etapa") ?? "") as FiltroEtapa;
  const busqueda = params.get("buscar") ?? "";
  const orden: OrdenClientes = params.get("orden") === "alfabetico" ? "alfabetico" : "recientes";

  const cambiarFiltro = (cambios: Record<string, string>) => {
    setLimite(POR_PAGINA);
    setParams((actuales) => {
      const nuevos = new URLSearchParams(actuales);
      Object.entries(cambios).forEach(([clave, valor]) => (valor ? nuevos.set(clave, valor) : nuevos.delete(clave)));
      return nuevos;
    }, { replace: true });
  };

  const clientes = useMemo(() => data ?? [], [data]);
  const totales = useMemo(() => Object.fromEntries(
    (["mis", "todos", "sin_asignar", "inactivos"] as VistaClientes[]).map((item) => [
      item, clientesDeVista(clientes, item, usuarioId).length,
    ]),
  ) as Record<VistaClientes, number>, [clientes, usuarioId]);
  const deVista = useMemo(() => clientesDeVista(clientes, vista, usuarioId), [clientes, vista, usuarioId]);
  const sinEtapa = filtrarEtapa(deVista, "sin_etapa").length;
  const resultado = useMemo(
    () => ordenarClientes(filtrarEtapa(buscarClientes(deVista, busqueda), etapa), orden),
    [deVista, busqueda, etapa, orden],
  );
  // Evita registrar dos veces a un cliente que ya existe a nombre de otra ejecutiva.
  const enOtrasVistas = busqueda.trim() && resultado.length === 0
    ? buscarClientes(clientesDeVista(clientes, "todos", usuarioId), busqueda).length
    : 0;

  const cambiarEstado = async () => {
    if (!porCambiar) return;
    const reactivar = porCambiar.estado === "inactivo";
    const nombre = getClientName(porCambiar);
    try {
      await (reactivar ? activar : desactivar).mutateAsync(porCambiar.id);
      setAviso(reactivar
        ? { type: "success", title: "Cliente activado", description: `${nombre} volvió a la lista de activos.` }
        : { type: "success", title: "Cliente desactivado", description: `${nombre} pasó a la vista «Inactivos».` });
    } catch (e) {
      setAviso({
        type: "error",
        title: "No se pudo cambiar el estado",
        description: e instanceof Error ? e.message : "Inténtalo nuevamente.",
      });
    }
    setPorCambiar(null);
  };

  const cargando = isLoading || cargandoEjecutivos;
  const reactivando = porCambiar?.estado === "inactivo";

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Contactos / CRM</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tus clientes, sus personas de contacto y la etapa en que se encuentran.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreando(true)}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Nuevo cliente
        </button>
      </div>

      <div role="group" aria-label="Vista de clientes" className="flex flex-wrap gap-2">
        {!cargando && vistas.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={vista === item}
            onClick={() => cambiarFiltro({ vista: item, etapa: "" })}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${vista === item
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:bg-secondary"}`}
          >
            {NOMBRE_VISTA[item]}
            <span className={`text-xs ${vista === item ? "" : "text-muted-foreground"}`}>{totales[item]}</span>
          </button>
        ))}
      </div>

      <div role="group" aria-label="Filtrar por etapa" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ETAPAS.map((item) => {
          const elegida = etapa === item.valor;
          return (
            <button
              key={item.valor}
              type="button"
              aria-pressed={elegida}
              onClick={() => cambiarFiltro({ etapa: elegida ? "" : item.valor })}
              className={`rounded-xl border bg-card px-4 py-3 text-left transition-colors ${elegida
                ? "border-primary ring-2 ring-primary/20"
                : "border-border hover:border-primary/50"}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className={`${ETIQUETA_ETAPA} ${COLOR_ETAPA[item.valor]}`}>{item.nombre}</span>
                <strong className="text-2xl font-semibold text-foreground">
                  {cargando ? "–" : filtrarEtapa(deVista, item.valor).length}
                </strong>
              </span>
              <span className="mt-1.5 block text-xs text-muted-foreground">{item.detalle}</span>
            </button>
          );
        })}
      </div>

      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <label className="flex h-11 min-w-0 shrink-0 items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:border-primary sm:flex-1 sm:shrink">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              aria-label="Buscar cliente"
              value={busqueda}
              onChange={(event) => cambiarFiltro({ buscar: event.target.value })}
              placeholder="Buscar por nombre, alias, NIT, teléfono o persona…"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          <select
            aria-label="Ordenar clientes"
            value={orden}
            onChange={(event) => cambiarFiltro({ orden: event.target.value === "alfabetico" ? "alfabetico" : "" })}
            className="h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="recientes">Más recientes primero</option>
            <option value="alfabetico">Nombre A–Z</option>
          </select>
        </div>

        {!cargando && !isError && (
          <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
            <span role="status">{resultado.length} {resultado.length === 1 ? "cliente" : "clientes"}</span>
            {etapa && (
              <button
                type="button"
                onClick={() => cambiarFiltro({ etapa: "" })}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary"
              >
                {etapa === "sin_etapa" ? "Sin etapa" : nombreEtapa(etapa)}
                <X className="h-3 w-3" aria-label="Quitar filtro" />
              </button>
            )}
            {sinEtapa > 0 && !etapa && (
              <button type="button" onClick={() => cambiarFiltro({ etapa: "sin_etapa" })} className="font-medium text-primary hover:underline">
                Ver {sinEtapa} sin etapa
              </button>
            )}
          </div>
        )}

        {cargando ? (
          <Mensaje>Cargando clientes…</Mensaje>
        ) : isError ? (
          <Mensaje>
            <span className="text-destructive">No se pudieron cargar los clientes. {error instanceof Error ? error.message : ""}</span>
            <BotonMensaje onClick={() => void refetch()}>Reintentar</BotonMensaje>
          </Mensaje>
        ) : resultado.length === 0 ? (
          <Mensaje>
            {busqueda.trim()
              ? `No hay resultados para «${busqueda.trim()}» en ${NOMBRE_VISTA[vista]}${etapa ? " con esa etapa" : ""}.`
              : vista === "mis" && !etapa ? "Todavía no tienes clientes asignados." : "No hay clientes en esta vista."}
            {enOtrasVistas > 0 ? (
              <BotonMensaje onClick={() => cambiarFiltro({ vista: "todos", etapa: "" })}>
                Ver {enOtrasVistas} {enOtrasVistas === 1 ? "coincidencia" : "coincidencias"} en Todos
              </BotonMensaje>
            ) : vista === "mis" && !busqueda && !etapa && (
              <BotonMensaje onClick={() => cambiarFiltro({ vista: "sin_asignar" })}>Ver clientes sin asignar</BotonMensaje>
            )}
          </Mensaje>
        ) : (
          <>
            <div className={`hidden gap-4 border-y border-border bg-secondary/30 px-5 py-2.5 text-xs font-semibold text-muted-foreground lg:grid ${COLUMNAS}`}>
              <span>Cliente</span>
              <span>Persona de contacto</span>
              <span className="hidden xl:block">Ubicación</span>
              <span>Etapa</span>
              <span>Ejecutiva</span>
              <span />
            </div>
            <ul className="divide-y divide-border border-t border-border lg:border-t-0">
              {resultado.slice(0, limite).map((cliente) => (
                <FilaCliente
                  key={cliente.id}
                  cliente={cliente}
                  esMio={cliente.ejecutivo_asignado === usuarioId}
                  filtros={params.size ? `?${params}` : ""}
                  onCambiarEstado={() => setPorCambiar(cliente)}
                />
              ))}
            </ul>
            {resultado.length > limite && (
              <div className="border-t border-border p-4 text-center">
                <BotonMensaje onClick={() => setLimite((actual) => actual + POR_PAGINA)}>
                  Mostrar más ({resultado.length - limite} restantes)
                </BotonMensaje>
              </div>
            )}
          </>
        )}
      </section>

      {creando && (
        <NuevaCuentaComercialWizard
          open
          onClose={() => setCreando(false)}
          onSuccess={(id) => {
            setCreando(false);
            navigate(`/clientes/${id}`);
          }}
        />
      )}

      <ConfirmDialog
        open={!!porCambiar}
        title={reactivando ? "¿Activar cliente?" : "¿Desactivar cliente?"}
        description={porCambiar
          ? reactivando
            ? `${getClientName(porCambiar)} volverá a la lista de activos y se le podrán hacer ofertas.`
            : `${getClientName(porCambiar)} dejará de aparecer en la lista y no se le podrán hacer ofertas nuevas. Su historial se conserva y puedes activarlo cuando quieras.`
          : ""}
        confirmText={reactivando ? "Activar" : "Desactivar"}
        loading={activar.isPending || desactivar.isPending}
        onCancel={() => setPorCambiar(null)}
        onConfirm={() => void cambiarEstado()}
      />

      {aviso && <Toast open {...aviso} onClose={() => setAviso(null)} />}
    </div>
  );
}

function FilaCliente({ cliente, esMio, filtros, onCambiarEstado }: {
  cliente: CuentaComercial;
  esMio: boolean;
  filtros: string;
  onCambiarEstado: () => void;
}) {
  const nombre = getClientName(cliente);
  const documento = cliente.numero_documento
    ? `${cliente.documento_identidad?.toUpperCase() ?? ""} ${cliente.numero_documento}`.trim()
    : "";
  const alias = cliente.alias && cliente.alias.toLowerCase() !== nombre.toLowerCase() ? cliente.alias : "";
  const persona = cliente.contacto_principal;
  const nombrePersona = persona ? [persona.nombres, persona.apellido_paterno].filter(Boolean).join(" ") : "";
  const datoPersona = persona ? persona.telefono || persona.correo || persona.cargo : cliente.telefono || cliente.correo;
  const otrasPersonas = Math.max(cliente.contactos_count - 1, 0);
  const sitio = cliente.ubicacion_principal;
  const ubicacion = sitio
    ? [sitio.alias, sitio.ciudad || sitio.departamento].filter(Boolean).join(" · ")
    : cliente.direccion;
  const otrosSitios = Math.max(cliente.ubicaciones_count - 1, 0);

  return (
    // El enlace del nombre cubre toda la fila; el menú queda por encima.
    <li className={`relative grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-4 gap-y-3 px-4 py-3.5 transition-colors hover:bg-secondary/40 sm:px-5 ${COLUMNAS}`}>
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
          {getInitials(nombre)}
        </span>
        <div className="min-w-0">
          <Link
            to={`/clientes/${cliente.id}`}
            state={{ filtros }}
            title={nombre}
            className="block truncate text-sm font-semibold text-foreground outline-none after:absolute after:inset-0 hover:text-primary focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary"
          >
            {nombre}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            {[alias, documento].filter(Boolean).join(" · ") || "Sin documento"}
          </p>
        </div>
      </div>

      <div className="col-span-2 min-w-0 pl-[3.25rem] lg:col-span-1 lg:pl-0">
        {nombrePersona || datoPersona ? (
          <>
            <p className="flex items-center gap-1.5 text-sm text-foreground">
              <UserRound className="h-3.5 w-3.5 shrink-0 text-muted-foreground lg:hidden" />
              <span className="truncate">{nombrePersona || "Teléfono general"}</span>
              {otrasPersonas > 0 && <span className="shrink-0 text-xs text-muted-foreground">+{otrasPersonas}</span>}
            </p>
            {datoPersona && <p className="truncate text-xs text-muted-foreground">{datoPersona}</p>}
          </>
        ) : <p className="text-sm text-muted-foreground">Sin persona de contacto</p>}
      </div>

      <p className="hidden min-w-0 items-center gap-1.5 text-sm text-foreground xl:flex" title={sitio?.direccion || ubicacion}>
        <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className={`truncate ${ubicacion ? "" : "text-muted-foreground"}`}>{ubicacion || "Sin dirección"}</span>
        {otrosSitios > 0 && <span className="shrink-0 text-xs text-muted-foreground">+{otrosSitios}</span>}
      </p>

      <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-2 pl-[3.25rem] lg:contents">
        <span className={`${ETIQUETA_ETAPA} ${COLOR_ETAPA[cliente.etapa_crm]}`}>
          {nombreEtapa(cliente.etapa_crm)}
        </span>
        <span className={`truncate text-sm ${cliente.ejecutivo_asignado === null
          ? "font-medium text-amber-600"
          : esMio ? "font-medium text-foreground" : "text-muted-foreground"}`}>
          {cliente.ejecutivo_asignado === null ? "Sin asignar" : cliente.ejecutivo_nombre || "Asignado"}
        </span>
      </div>

      <div className="relative z-10 col-start-2 row-start-1 has-[[aria-expanded=true]]:z-30 lg:col-start-auto lg:row-start-auto">
        {cliente.puede_editar && (
          <MenuCliente nombre={nombre} inactivo={cliente.estado === "inactivo"} onCambiarEstado={onCambiarEstado} />
        )}
      </div>
    </li>
  );
}

function MenuCliente({ nombre, inactivo, onCambiarEstado }: { nombre: string; inactivo: boolean; onCambiarEstado: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !contenedor.current?.contains(event.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", cerrar);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", cerrar);
    };
  }, [abierto]);

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        aria-label={`Más acciones para ${nombre}`}
        aria-expanded={abierto}
        onClick={() => setAbierto((actual) => !actual)}
        className="flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {abierto && (
        <div className="absolute right-0 top-full z-20 mt-1 w-48 rounded-lg border border-border bg-card p-1 shadow-lg">
          <button
            type="button"
            onClick={() => { setAbierto(false); onCambiarEstado(); }}
            className={`w-full rounded-md px-3 py-2 text-left text-sm hover:bg-secondary ${inactivo ? "text-foreground" : "text-destructive"}`}
          >
            {inactivo ? "Activar cliente" : "Desactivar cliente"}
          </button>
        </div>
      )}
    </div>
  );
}

function Mensaje({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col items-center gap-3 border-t border-border px-5 py-12 text-center text-sm text-muted-foreground">{children}</div>;
}

function BotonMensaje({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary">
      {children}
    </button>
  );
}
