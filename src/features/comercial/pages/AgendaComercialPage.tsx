/**
 * Seguimiento: lo que cada ejecutiva tiene por hacer con sus clientes.
 *
 * Una actividad es «mía» si gestiono al cliente. Los filtros quedan en la
 * dirección de la página para no perderlos al volver de una oferta.
 */

import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Ban, CalendarClock, Check, CheckCircle2, CircleAlert, CalendarDays, ClipboardList, Plus, Search } from "lucide-react";

import { useAuthStore } from "@/app/store/auth.store";
import Toast from "@/components/ui/Toast";

import { agruparPorDia, diasEntre, esMia, faltaMotivoRechazo, fechaDe, grupoDe, nombreDelDia, saludo, type GrupoAgenda } from "../agenda.model";
import {
  useActividadesComerciales,
  useCuentasComerciales,
  useEjecutivosComerciales,
  useSolicitudComercial,
  useSolicitudesComerciales,
} from "../comercial.hooks";
import type { ActividadComercial, CierreOferta, CuentaComercial } from "../comercial.types";
import ActividadMenu from "../components/actividades/ActividadMenu";
import AvisoCancelada from "../components/actividades/AvisoCancelada";
import CompletarActividadModal from "../components/actividades/CompletarActividadModal";
import NuevaActividadModal from "../components/actividades/NuevaActividadModal";
import ReprogramarActividadModal from "../components/actividades/ReprogramarActividadModal";
import MotivoCierre from "../components/ofertas/MotivoCierre";
import RegistrarComunicacionModal from "../components/RegistrarComunicacionModal";
import { getActividadIcon, getActividadTipoLabel, getClientName } from "../utils/comercial.formatters";

const POR_PAGINA = 40;
const GRUPOS: { valor: GrupoAgenda; nombre: string; detalle: string; vacio: string; icono: typeof Check }[] = [
  { valor: "atrasadas", nombre: "Atrasadas", detalle: "Requieren atención", vacio: "No tienes nada atrasado. ¡Buen trabajo!", icono: CircleAlert },
  { valor: "hoy", nombre: "Hoy", detalle: "Para hacer hoy", vacio: "No hay actividades para hoy.", icono: CalendarDays },
  { valor: "proximas", nombre: "Próximas", detalle: "Desde mañana", vacio: "No hay actividades próximas.", icono: CalendarClock },
  { valor: "completadas", nombre: "Completadas", detalle: "Historial", vacio: "Todavía no hay actividades completadas.", icono: CheckCircle2 },
  { valor: "canceladas", nombre: "Canceladas", detalle: "Ya no eran necesarias", vacio: "No hay actividades canceladas.", icono: Ban },
];

const TERMINADAS = new Set<GrupoAgenda>(["completadas", "canceladas"]);

type Item = ActividadComercial & { cliente?: CuentaComercial; mia: boolean; grupo: GrupoAgenda; cierre?: CierreOferta | null; faltaMotivo: boolean };
type Ventana = { tipo: "completar" | "reprogramar" | "editar" | "comunicacion" | "rechazo" | "cancelada"; actividad: ActividadComercial };

export default function AgendaComercialPage() {
  const user = useAuthStore((state) => state.user);
  const [params, setParams] = useSearchParams();
  const [ahora] = useState(() => new Date());
  const [creando, setCreando] = useState(false);
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [aviso, setAviso] = useState<{ type: "success" | "error"; title: string; description?: string } | null>(null);
  const [limite, setLimite] = useState(POR_PAGINA);

  const { data: actividades = [], isLoading, isError, error, refetch } = useActividadesComerciales();
  const { data: clientes = [], isLoading: cargandoClientes } = useCuentasComerciales();
  const { data: ejecutivos = [], isLoading: cargandoEjecutivos } = useEjecutivosComerciales();
  const { data: ofertas = [] } = useSolicitudesComerciales();

  const comunicacionDe = ventana?.tipo === "comunicacion" || ventana?.tipo === "rechazo" ? ventana.actividad : null;
  const { data: oferta } = useSolicitudComercial(comunicacionDe?.solicitud_comercial ?? 0);
  const ultimaVersion = [...(oferta?.productosCotizados ?? [])]
    .sort((a, b) => b.cotizacionVersion.version - a.cotizacionVersion.version)[0]?.cotizacionVersion.id ?? null;

  const cargando = isLoading || cargandoClientes || cargandoEjecutivos;
  const esEjecutivo = ejecutivos.some((item) => item.id === user?.id);
  const soloMias = esEjecutivo && params.get("vista") !== "todas";
  const busqueda = params.get("buscar") ?? "";

  const todas = useMemo<Item[]>(() => {
    const porId = new Map(clientes.map((item) => [item.id, item]));
    const porOferta = new Map(ofertas.map((item) => [item.id, item]));
    return actividades.map((actividad) => {
      const cliente = porId.get(actividad.cuenta_comercial);
      const ofertaSeguida = porOferta.get(actividad.solicitud_comercial ?? 0);
      return {
        ...actividad, cliente, grupo: grupoDe(actividad, ahora), mia: esMia(actividad, cliente, user?.id),
        cierre: ofertaSeguida?.cierre, faltaMotivo: faltaMotivoRechazo(actividad, ofertaSeguida?.estado),
      };
    });
  }, [actividades, clientes, ofertas, ahora, user?.id]);
  const visibles = useMemo(() => (soloMias ? todas.filter((item) => item.mia) : todas), [todas, soloMias]);
  const total = (grupo: GrupoAgenda) => visibles.filter((item) => item.grupo === grupo).length;

  // Sin elegir nada, se abre lo de hoy; si hoy no hay nada, lo atrasado.
  const elegido = GRUPOS.find((item) => item.valor === params.get("ver"))?.valor;
  const grupo: GrupoAgenda = elegido ?? (total("hoy") === 0 && total("atrasadas") > 0 ? "atrasadas" : "hoy");
  const datosGrupo = GRUPOS.find((item) => item.valor === grupo)!;

  const filtradas = useMemo(() => {
    const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
    return visibles.filter((item) => {
      if (item.grupo !== grupo) return false;
      const texto = normalizar([
        item.descripcion, item.resultado, item.cliente && getClientName(item.cliente), item.cliente?.alias,
        item.cliente?.ejecutivo_nombre, item.solicitud_comercial && `oferta #${item.solicitud_comercial}`,
      ].filter(Boolean).join(" "));
      return palabras.every((palabra) => texto.includes(palabra));
    });
  }, [visibles, grupo, busqueda]);
  const dias = useMemo(() => agruparPorDia(filtradas, grupo), [filtradas, grupo]);

  const cambiarFiltro = (cambios: Record<string, string>) => {
    setLimite(POR_PAGINA);
    setParams((actuales) => {
      const nuevos = new URLSearchParams(actuales);
      Object.entries(cambios).forEach(([clave, valor]) => (valor ? nuevos.set(clave, valor) : nuevos.delete(clave)));
      return nuevos;
    }, { replace: true });
  };

  let mostradas = 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-muted-foreground">
            {ahora.toLocaleDateString("es-BO", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">{saludo(ahora)}, {user?.first_name || user?.username || "Usuario"}</h1>
        </div>
        <div className="flex gap-2">
          <Link to="/requerimientos" className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-secondary">
            <ClipboardList className="shrink-0 h-4 w-4" />Nueva oferta
          </Link>
          <button type="button" onClick={() => setCreando(true)} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="shrink-0 h-4 w-4" />Nueva actividad
          </button>
        </div>
      </div>

      <div role="group" aria-label="Filtrar actividades" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {GRUPOS.map(({ valor, nombre, detalle, icono: Icono }) => {
          const alerta = valor === "atrasadas" && !cargando && total(valor) > 0;
          return (
            <button
              key={valor}
              type="button"
              aria-pressed={grupo === valor}
              onClick={() => cambiarFiltro({ ver: valor })}
              className={`rounded-xl border bg-card px-4 py-3 text-left transition-colors ${grupo === valor
                ? "border-primary ring-2 ring-primary/20"
                : "border-border hover:border-primary/50"}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Icono className={`h-4 w-4 shrink-0 ${alerta ? "text-destructive" : "text-muted-foreground"}`} />{nombre}
                </span>
                <strong className={`text-2xl font-semibold ${alerta ? "text-destructive" : "text-foreground"}`}>{cargando ? "–" : total(valor)}</strong>
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{detalle}</span>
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
              aria-label="Buscar actividad"
              value={busqueda}
              onChange={(event) => cambiarFiltro({ buscar: event.target.value, ver: grupo })}
              placeholder="Buscar por cliente, actividad u oferta…"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          {esEjecutivo && (
            <div role="group" aria-label="Ver actividades de" className="flex rounded-lg border border-border p-1">
              {[{ mias: true, nombre: "Mis actividades" }, { mias: false, nombre: "Todas" }].map((item) => (
                <button
                  key={item.nombre}
                  type="button"
                  aria-pressed={soloMias === item.mias}
                  onClick={() => cambiarFiltro({ vista: item.mias ? "" : "todas" })}
                  className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${soloMias === item.mias ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}
                >
                  {item.nombre}
                </button>
              ))}
            </div>
          )}
        </div>

        {cargando ? <Mensaje>Cargando actividades…</Mensaje> : isError ? (
          <Mensaje>
            <span className="text-destructive">No se pudieron cargar las actividades. {error instanceof Error ? error.message : ""}</span>
            <Boton onClick={() => void refetch()}>Reintentar</Boton>
          </Mensaje>
        ) : filtradas.length === 0 ? (
          <Mensaje>
            {busqueda.trim() ? `No hay resultados para «${busqueda.trim()}» en ${datosGrupo.nombre}.` : datosGrupo.vacio}
            {!busqueda && !TERMINADAS.has(grupo) && <Boton onClick={() => setCreando(true)}>Agendar una actividad</Boton>}
          </Mensaje>
        ) : (
          <>
            {dias.map(({ dia, items }) => {
              const visiblesDelDia = items.slice(0, Math.max(limite - mostradas, 0));
              mostradas += items.length;
              if (visiblesDelDia.length === 0) return null;
              return (
                <div key={dia.getTime()} className="border-b border-border last:border-b-0">
                  <h2 className="bg-secondary/30 px-4 py-2 text-xs font-semibold text-muted-foreground sm:px-5">
                    {nombreDelDia(dia, ahora)}
                    {grupo === "atrasadas" && <span className="font-medium text-destructive"> · {textoAtraso(diasEntre(dia, ahora))}</span>}
                  </h2>
                  <ul className="divide-y divide-border">
                    {visiblesDelDia.map((item) => (
                      <Fila key={item.id} item={item} ahora={ahora} verEjecutivo={!soloMias} abrir={(tipo) => setVentana({ tipo, actividad: item })} />
                    ))}
                  </ul>
                </div>
              );
            })}
            {filtradas.length > limite && (
              <div className="border-t border-border p-4 text-center">
                <Boton onClick={() => setLimite((actual) => actual + POR_PAGINA)}>Mostrar más ({filtradas.length - limite} restantes)</Boton>
              </div>
            )}
          </>
        )}
      </section>

      <NuevaActividadModal
        open={creando || ventana?.tipo === "editar"}
        actividad={ventana?.tipo === "editar" ? ventana.actividad : undefined}
        onClose={() => { setCreando(false); setVentana(null); }}
        onSuccess={(realizada) => setAviso({
          type: "success",
          title: ventana?.tipo === "editar" ? "Cambios guardados" : realizada ? "Actividad registrada" : "Actividad agendada",
        })}
      />
      {ventana?.tipo === "completar" && (
        <CompletarActividadModal
          actividad={ventana.actividad}
          onClose={() => setVentana(null)}
          onSuccess={(conProximo, ofertaRechazada) => setAviso({ type: "success", title: ofertaRechazada ? "Actividad completada y oferta rechazada" : "Actividad completada", description: conProximo ? "El próximo seguimiento ya está en tu agenda." : undefined })}
        />
      )}
      {ventana?.tipo === "reprogramar" && (
        <ReprogramarActividadModal
          actividad={ventana.actividad}
          onClose={() => setVentana(null)}
          onSuccess={(fecha) => setAviso({ type: "success", title: "Actividad reprogramada", description: `${nombreDelDia(fecha, new Date())}, ${hora(fecha)}` })}
        />
      )}
      {ventana?.tipo === "cancelada" && <AvisoCancelada actividad={ventana.actividad} onClose={() => setVentana(null)} />}
      {comunicacionDe && (ventana?.tipo !== "rechazo" || ultimaVersion) && (
        <RegistrarComunicacionModal
          key={comunicacionDe.id}
          open
          solicitudInicial={comunicacionDe.solicitud_comercial ?? undefined}
          cotizacionVersionInicial={ultimaVersion}
          actividadComercialInicial={comunicacionDe.id}
          accionInicial={ventana?.tipo === "rechazo" ? "rechazar" : "ninguna"}
          onSuccess={(accion) => { if (accion === "rechazar") setAviso({ type: "success", title: "Oferta rechazada", description: "El motivo ya cuenta en el dashboard." }); }}
          onClose={() => setVentana(null)}
        />
      )}
      {aviso && <Toast open {...aviso} onClose={() => setAviso(null)} />}
    </div>
  );
}

const hora = (fecha: Date) => fecha.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });
const textoAtraso = (dias: number) => `${dias} ${dias === 1 ? "día" : "días"} de atraso`;

function Fila({ item, ahora, verEjecutivo, abrir }: {
  item: Item;
  ahora: Date;
  verEjecutivo: boolean;
  abrir: (tipo: Ventana["tipo"]) => void;
}) {
  const Icono = getActividadIcon(item.tipo);
  const fecha = fechaDe(item);
  const pendiente = !TERMINADAS.has(item.grupo);
  const gestiona = Boolean(item.cliente?.puede_editar);

  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span title={getActividadTipoLabel(item.tipo)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icono className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="break-words text-sm font-medium text-foreground">{item.descripcion}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className={item.grupo === "hoy" && fecha < ahora ? "font-medium text-amber-600" : ""}>
              {hora(fecha)}{item.grupo === "hoy" && fecha < ahora && " · Ya pasó la hora"}
            </span>
            <span aria-hidden>·</span>
            <Link to={`/clientes/${item.cuenta_comercial}`} className="font-medium text-foreground hover:text-primary hover:underline">
              {item.cliente ? getClientName(item.cliente) : "Cliente"}
            </Link>
            {item.solicitud_comercial && <>
              <span aria-hidden>·</span>
              <Link to={`/requerimientos/${item.solicitud_comercial}`} className="font-medium text-primary hover:underline">Oferta #{item.solicitud_comercial}</Link>
              {item.cierre && <MotivoCierre cierre={item.cierre} oferta={`Oferta #${item.solicitud_comercial}`} solicitudId={item.solicitud_comercial} />}
            </>}
            {verEjecutivo && <><span aria-hidden>·</span><span>{item.cliente?.ejecutivo_nombre || "Sin asignar"}</span></>}
          </p>
          {!pendiente && item.resultado && <p className="mt-1 break-words text-xs text-muted-foreground">Resultado: <span className="text-foreground">{item.resultado}</span></p>}
          {item.faltaMotivo && (
            <p className="mt-2 flex w-fit flex-wrap items-center gap-x-2 rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs text-foreground">
              Falta el motivo: la oferta sigue abierta.
              {gestiona && <button type="button" onClick={() => abrir("rechazo")} className="font-semibold text-primary hover:underline">Registrar motivo</button>}
            </p>
          )}
        </div>
      </div>
      {gestiona && (
        <div className="flex shrink-0 items-center gap-2 pl-12 lg:pl-0">
          {pendiente && <>
            <button type="button" onClick={() => abrir("completar")} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
              <Check className="shrink-0 h-3.5 w-3.5" />Completar
            </button>
            <button type="button" onClick={() => abrir("reprogramar")} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary">
              <CalendarClock className="shrink-0 h-3.5 w-3.5" />Reprogramar
            </button>
          </>}
          <ActividadMenu
            actividad={item}
            sinAccionesPrincipales
            onEdit={() => abrir("editar")}
            onCancelada={() => abrir("cancelada")}
            onRegistrarComunicacion={() => abrir("comunicacion")}
          />
        </div>
      )}
    </li>
  );
}

function Mensaje({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col items-center gap-3 px-5 py-12 text-center text-sm text-muted-foreground">{children}</div>;
}

function Boton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary">
      {children}
    </button>
  );
}
