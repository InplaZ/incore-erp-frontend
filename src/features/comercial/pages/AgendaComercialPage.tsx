/**
 * Seguimiento: una fila por oferta, con la conversación con el cliente.
 *
 * Lo que se registra en la oferta (envíos, cambios, aceptación, rechazo) llega
 * solo; aquí únicamente se anotan los contactos. Lo que aún no tiene oferta
 * aparece como actividad. Los filtros quedan en la dirección de la página para
 * no perderlos al volver de una oferta.
 */

import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Ban, CalendarClock, CheckCircle2, ChevronDown, CircleAlert, CalendarDays, ClipboardList, FileText, PhoneCall, Plus, Search } from "lucide-react";

import { useAuthStore } from "@/app/store/auth.store";
import Toast from "@/components/ui/Toast";

import { agruparPorDia, diasEntre, esMia, fechaDe, grupoDe, nombreDelDia, saludo, type GrupoAgenda } from "../agenda.model";
import { useActividadesComerciales, useCuentasComerciales, useNegociaciones } from "../comercial.hooks";
import type { ActividadComercial, CuentaComercial, OfertaNegociacion } from "../comercial.types";
import ActividadMenu from "../components/actividades/ActividadMenu";
import AvisoCancelada from "../components/actividades/AvisoCancelada";
import NuevaActividadModal from "../components/actividades/NuevaActividadModal";
import ContactoModal from "../components/negociacion/ContactoModal";
import IdasYVueltas from "../components/negociacion/IdasYVueltas";
import MotivoCierre from "../components/ofertas/MotivoCierre";
import { dinero, fechaDeOferta, grupoDeOferta, resumenDe, urgente } from "../negociacion.model";
import { getActividadIcon, getActividadTipoLabel, getClientName } from "../utils/comercial.formatters";

const POR_PAGINA = 40;
const GRUPOS: { valor: GrupoAgenda; nombre: string; detalle: string; vacio: string; icono: typeof Ban }[] = [
  { valor: "atrasadas", nombre: "Atrasadas", detalle: "Requieren atención", vacio: "No tienes nada atrasado. ¡Buen trabajo!", icono: CircleAlert },
  { valor: "hoy", nombre: "Hoy", detalle: "Para hacer hoy", vacio: "No hay nada para hoy.", icono: CalendarDays },
  { valor: "proximas", nombre: "Próximas", detalle: "Desde mañana", vacio: "No hay contactos próximos.", icono: CalendarClock },
  { valor: "completadas", nombre: "Completadas", detalle: "Aceptadas y rechazadas", vacio: "Todavía no hay nada completado.", icono: CheckCircle2 },
  { valor: "canceladas", nombre: "Canceladas", detalle: "Cerradas sin respuesta", vacio: "No hay nada cancelado.", icono: Ban },
];

const TERMINADAS = new Set<GrupoAgenda>(["completadas", "canceladas"]);

type Item = { clave: string; fecha: Date; grupo: GrupoAgenda; mia: boolean; texto: string } & (
  | { oferta: OfertaNegociacion; actividad?: undefined; cliente?: undefined }
  | { actividad: ActividadComercial; cliente?: CuentaComercial; oferta?: undefined }
);
type Ventana = { tipo: "contacto" | "editar" | "cancelada"; item: Item };

export default function AgendaComercialPage() {
  const user = useAuthStore((state) => state.user);
  const [params, setParams] = useSearchParams();
  const [ahora] = useState(() => new Date());
  const [creando, setCreando] = useState(false);
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [aviso, setAviso] = useState<{ title: string; description?: string } | null>(null);
  const [limite, setLimite] = useState(POR_PAGINA);

  const { data: ofertas, isLoading: cargandoOfertas, isError: errorOfertas, refetch: recargarOfertas } = useNegociaciones();
  const { data: actividades, isLoading: cargandoActividades, isError: errorActividades, refetch: recargarActividades } = useActividadesComerciales();
  const { data: clientes, isLoading: cargandoClientes } = useCuentasComerciales();

  const cargando = cargandoOfertas || cargandoActividades || cargandoClientes;
  const isError = errorOfertas || errorActividades;
  const busqueda = params.get("buscar") ?? "";
  const abierta = params.get("abierta");

  const todas = useMemo<Item[]>(() => {
    const porId = new Map(clientes?.map((item) => [item.id, item]));
    const conOferta = new Set(ofertas?.map((item) => item.solicitud));
    const deOfertas: Item[] = (ofertas ?? []).map((oferta) => ({
      clave: `oferta-${oferta.id}`, oferta, fecha: fechaDeOferta(oferta), grupo: grupoDeOferta(oferta, ahora), mia: oferta.mia,
      texto: [oferta.numero, oferta.cliente, oferta.descripcion, oferta.ejecutivo, `oferta #${oferta.solicitud}`].join(" "),
    }));
    // Las actividades de una oferta ya se ven dentro de ella.
    const sueltas: Item[] = (actividades ?? []).filter((item) => !conOferta.has(item.solicitud_comercial ?? 0)).map((actividad) => {
      const cliente = porId.get(actividad.cuenta_comercial);
      return {
        clave: `actividad-${actividad.id}`, actividad, cliente, fecha: fechaDe(actividad), grupo: grupoDe(actividad, ahora),
        mia: esMia(actividad, cliente, user?.id),
        texto: [actividad.descripcion, actividad.resultado, cliente && getClientName(cliente), cliente?.alias, cliente?.ejecutivo_nombre].filter(Boolean).join(" "),
      };
    });
    return [...deOfertas, ...sueltas];
  }, [ofertas, actividades, clientes, ahora, user?.id]);
  const tieneMias = todas.some((item) => item.mia);
  const soloMias = tieneMias && params.get("vista") !== "todas";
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
      const texto = normalizar(item.texto);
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
              onClick={() => cambiarFiltro({ ver: valor, abierta: "" })}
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
              aria-label="Buscar"
              value={busqueda}
              onChange={(event) => cambiarFiltro({ buscar: event.target.value, ver: grupo })}
              placeholder="Buscar por cliente, oferta o producto…"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          {tieneMias && (
            <div role="group" aria-label="Ver los clientes de" className="flex rounded-lg border border-border p-1">
              {[{ mias: true, nombre: "Mis clientes" }, { mias: false, nombre: "Todos" }].map((item) => (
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

        {cargando ? <Mensaje>Cargando seguimiento…</Mensaje> : isError ? (
          <Mensaje>
            <span className="text-destructive">No se pudo cargar el seguimiento.</span>
            <Boton onClick={() => { void recargarOfertas(); void recargarActividades(); }}>Reintentar</Boton>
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
                      item.oferta ? (
                        <FilaOferta
                          key={item.clave} oferta={item.oferta} fecha={item.fecha} ahora={ahora} grupo={grupo} verEjecutivo={!soloMias}
                          abierta={abierta === String(item.oferta.id)}
                          onAbrir={() => cambiarFiltro({ abierta: abierta === String(item.oferta.id) ? "" : String(item.oferta.id), ver: grupo })}
                          onContacto={() => setVentana({ tipo: "contacto", item })}
                        />
                      ) : (
                        <FilaActividad key={item.clave} item={item} ahora={ahora} verEjecutivo={!soloMias} abrir={(tipo) => setVentana({ tipo, item })} />
                      )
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
        actividad={ventana?.tipo === "editar" ? ventana.item.actividad : undefined}
        onClose={() => { setCreando(false); setVentana(null); }}
        onSuccess={(realizada) => setAviso({
          title: ventana?.tipo === "editar" ? "Cambios guardados" : realizada ? "Actividad registrada" : "Actividad agendada",
        })}
      />
      {ventana?.tipo === "contacto" && (
        <ContactoModal
          titulo={ventana.item.oferta ? `${ventana.item.oferta.cliente} · ${ventana.item.oferta.numero}` : ventana.item.actividad.descripcion}
          solicitud={ventana.item.oferta?.solicitud} actividad={ventana.item.actividad?.id}
          onClose={() => setVentana(null)}
          onGuardado={(proximo) => setAviso({
            title: "Contacto registrado",
            description: proximo ? `Próximo contacto: ${nombreDelDia(proximo, new Date()).toLowerCase()}, ${hora(proximo)}` : undefined,
          })}
        />
      )}
      {ventana?.tipo === "cancelada" && ventana.item.actividad && <AvisoCancelada actividad={ventana.item.actividad} onClose={() => setVentana(null)} />}
      {aviso && <Toast open {...aviso} onClose={() => setAviso(null)} />}
    </div>
  );
}

const hora = (fecha: Date) => fecha.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });
const textoAtraso = (dias: number) => `${dias} ${dias === 1 ? "día" : "días"} de atraso`;

const PRIMARIO = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90";
const SECUNDARIO = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary";

function Hora({ fecha, vencida }: { fecha: Date; vencida: boolean }) {
  return <span className={vencida ? "font-medium text-amber-600" : ""}>{hora(fecha)}{vencida && " · Ya pasó la hora"}</span>;
}

function FilaOferta({ oferta, fecha, ahora, grupo, abierta, verEjecutivo, onAbrir, onContacto }: {
  oferta: OfertaNegociacion;
  fecha: Date;
  ahora: Date;
  grupo: GrupoAgenda;
  abierta: boolean;
  verEjecutivo: boolean;
  onAbrir: () => void;
  onContacto: () => void;
}) {
  const { version, cierre, pedido } = oferta;
  const activa = oferta.turno !== "terminada";
  const color = urgente(oferta, ahora) ? "bg-destructive/15" : oferta.situacion === "aceptada" ? "bg-emerald-500/20"
    : oferta.turno === "cliente" ? "bg-sky-500/15" : "bg-amber-500/20";
  // En borrador se corrige en la misma oferta; si ya se envió, allí se prepara otra versión.
  const porEnviar = oferta.situacion === "por_enviar" || oferta.situacion === "cambio_pedido" || oferta.situacion === "reabierta";
  const enlace = `/requerimientos/${oferta.solicitud}${version ? `?version=${version.id}` : ""}`;

  return (
    <li className="px-4 py-3.5 sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <button type="button" onClick={onAbrir} aria-expanded={abierta} className="flex min-w-0 flex-1 items-start gap-3 text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileText className="h-4 w-4" /></span>
          <span className="min-w-0">
            <span className="flex items-center gap-1 text-sm font-medium text-foreground">
              <span className="min-w-0 break-words">{oferta.cliente} · {oferta.numero}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${abierta ? "rotate-180" : ""}`} />
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <Hora fecha={fecha} vencida={grupo === "hoy" && fecha < ahora} />
              {version && <><span aria-hidden>·</span><span>V{version.numero} · {dinero(version.moneda, version.total)}</span></>}
              {verEjecutivo && <><span aria-hidden>·</span><span>{oferta.ejecutivo || "Sin asignar"}</span></>}
            </span>
            <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">{oferta.proximo?.descripcion || oferta.descripcion}</span>
          </span>
        </button>
        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-12 lg:justify-end lg:pl-0">
          {cierre ? <MotivoCierre cierre={cierre} oferta={oferta.numero} />
            : <span className={`rounded-full px-2.5 py-1 text-xs font-medium text-foreground ${color}`}>{resumenDe(oferta, ahora)}</span>}
          {activa && oferta.gestiona && <button type="button" onClick={onContacto} className={porEnviar ? SECUNDARIO : PRIMARIO}><PhoneCall className="h-3.5 w-3.5 shrink-0" />Registrar contacto</button>}
          {pedido && <Link to={`/pedido?pedido=${pedido.id}`} className={SECUNDARIO}>Ver pedido</Link>}
          <Link to={enlace} className={activa && oferta.gestiona && porEnviar ? PRIMARIO : SECUNDARIO}>{activa && oferta.gestiona && porEnviar ? "Preparar y enviar" : "Ver oferta"}</Link>
        </div>
      </div>
      {abierta && <div className="mt-4 rounded-xl border border-border bg-background p-4"><IdasYVueltas movimientos={oferta.movimientos} /></div>}
    </li>
  );
}

function FilaActividad({ item, ahora, verEjecutivo, abrir }: {
  item: Item & { actividad: ActividadComercial };
  ahora: Date;
  verEjecutivo: boolean;
  abrir: (tipo: Ventana["tipo"]) => void;
}) {
  const { actividad, cliente, fecha, grupo } = item;
  const Icono = getActividadIcon(actividad.tipo);
  const pendiente = !TERMINADAS.has(grupo);

  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span title={getActividadTipoLabel(actividad.tipo)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icono className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="break-words text-sm font-medium text-foreground">{actividad.descripcion}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <Hora fecha={fecha} vencida={grupo === "hoy" && fecha < ahora} />
            <span aria-hidden>·</span>
            <Link to={`/clientes/${actividad.cuenta_comercial}`} className="font-medium text-foreground hover:text-primary hover:underline">
              {cliente ? getClientName(cliente) : "Cliente"}
            </Link>
            <span aria-hidden>·</span><span>Sin oferta</span>
            {verEjecutivo && <><span aria-hidden>·</span><span>{cliente?.ejecutivo_nombre || "Sin asignar"}</span></>}
          </p>
          {!pendiente && actividad.resultado && <p className="mt-1 break-words text-xs text-muted-foreground">Resultado: <span className="text-foreground">{actividad.resultado}</span></p>}
        </div>
      </div>
      {cliente?.puede_editar && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-12 lg:pl-0">
          {pendiente && <>
            <button type="button" onClick={() => abrir("contacto")} className={PRIMARIO}><PhoneCall className="h-3.5 w-3.5 shrink-0" />Registrar contacto</button>
            <Link to={`/requerimientos/?cliente=${actividad.cuenta_comercial}`} className={SECUNDARIO}>Crear oferta</Link>
          </>}
          <ActividadMenu actividad={actividad} sinAccionesPrincipales onEdit={() => abrir("editar")} onCancelada={() => abrir("cancelada")} />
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
