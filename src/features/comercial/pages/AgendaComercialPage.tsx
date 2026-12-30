/**
 * Mi agenda: una fila por oferta, con la conversación con el cliente.
 *
 * Lo que se registra en la oferta (envíos, cambios, aceptación, rechazo) llega
 * solo; aquí únicamente se anotan los contactos. Lo que aún no tiene oferta
 * aparece como actividad. Los filtros quedan en la dirección de la página para
 * no perderlos al volver de una oferta.
 */

import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, MessageCircle, MessagesSquare, Phone, PhoneCall, Plus } from "lucide-react";

import Toast from "@/components/ui/Toast";

import { useAgenda, type ItemAgenda } from "../agenda.hooks";
import { diaCorto, diasEntre, horaDe, nombreDelDia, ordenarPorFecha, type GrupoAgenda } from "../agenda.model";
import { contactoParaLlamar } from "../clientes.model";
import type { ActividadComercial, CuentaComercial, OfertaNegociacion } from "../comercial.types";
import ActividadMenu from "../components/actividades/ActividadMenu";
import AvisoCancelada from "../components/actividades/AvisoCancelada";
import NuevaActividadModal from "../components/actividades/NuevaActividadModal";
import ContactoModal from "../components/negociacion/ContactoModal";
import DetalleSeguimientoModal from "../components/negociacion/DetalleSeguimientoModal";
import MotivoCierre from "../components/ofertas/MotivoCierre";
import TablaCliente from "../components/TablaCliente";
import { useEstadoRegreso } from "../regreso";
import { dinero, resumenDe, tareaDe, urgente } from "../negociacion.model";
import { getActividadIcon, getActividadTipoLabel, getClientName } from "../utils/comercial.formatters";
import { enlaceWhatsApp } from "../utils/datosContacto";

const POR_PAGINA = 10;
const VISTAS: { valor: "hoy" | "proximas" | "terminadas"; nombre: string; ayuda: string; vacio: string; grupos: GrupoAgenda[] }[] = [
  { valor: "hoy", nombre: "Para hoy", ayuda: "Lo atrasado y lo de hoy", vacio: "No tienes nada para hoy. ¡Buen trabajo!", grupos: ["atrasadas", "hoy"] },
  { valor: "proximas", nombre: "Próximas", ayuda: "Desde mañana, y lo que revisa Producción", vacio: "No hay contactos próximos.", grupos: ["proximas"] },
  { valor: "terminadas", nombre: "Terminadas", ayuda: "Aceptadas, rechazadas, cerradas y canceladas", vacio: "Todavía no hay nada terminado.", grupos: ["completadas", "canceladas"] },
];
const TERMINADAS = new Set<GrupoAgenda>(["completadas", "canceladas"]);

type Ventana = { tipo: "contacto"; item: ItemAgenda } | { tipo: "pedido"; oferta: OfertaNegociacion } | { tipo: "editar" | "cancelada"; actividad: ActividadComercial };

export default function AgendaComercialPage() {
  const [params, setParams] = useSearchParams();
  const regreso = useEstadoRegreso();
  const [creando, setCreando] = useState(false);
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [aviso, setAviso] = useState<{ title: string; description?: string } | null>(null);
  const [pagina, setPagina] = useState(1);

  const { items: todas, ahora, pendientesDe, cargando, error, recargar } = useAgenda();
  const busqueda = params.get("buscar") ?? "";
  const abierta = params.get("abierta");

  const tieneMias = todas.some((item) => item.mia);
  const soloMias = tieneMias && params.get("vista") !== "todas";
  const visibles = useMemo(() => (soloMias ? todas.filter((item) => item.mia) : todas), [todas, soloMias]);
  // «Para hoy» es donde se trabaja: siempre se abre ahí. Acepta los nombres anteriores de los grupos.
  const elegida = params.get("ver");
  const vista = VISTAS.find((item) => item.valor === elegida || item.grupos.some((grupo) => grupo === elegida)) ?? VISTAS[0];
  const total = (grupos: GrupoAgenda[]) => visibles.filter((item) => grupos.includes(item.grupo)).length;
  const atrasadas = cargando ? 0 : total(["atrasadas"]);

  const buscando = busqueda.trim() !== "";
  // Al buscar se mira en todos los grupos: no hace falta saber en cuál está.
  const filtradas = useMemo(() => {
    const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
    return ordenarPorFecha(visibles.filter((item) => {
      if (palabras.length === 0) return vista.grupos.includes(item.grupo);
      const texto = normalizar(item.texto);
      return palabras.every((palabra) => texto.includes(palabra));
    }));
  }, [visibles, vista, busqueda]);
  const terminadas = !buscando && vista.valor === "terminadas";
  const verEjecutivo = !soloMias;

  const itemAbierto = todas.find((item) => item.oferta && String(item.oferta.id) === abierta);

  const cambiarFiltro = (cambios: Record<string, string>) => {
    setPagina(1);
    setParams((actuales) => {
      const nuevos = new URLSearchParams(actuales);
      Object.entries(cambios).forEach(([clave, valor]) => (valor ? nuevos.set(clave, valor) : nuevos.delete(clave)));
      return nuevos;
    }, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Mi agenda</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">A quién contactar, por qué pedido u oferta, y qué falta enviar. {nombreDelDia(ahora, ahora)}.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setCreando(true)} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-secondary">
            <CalendarClock className="shrink-0 h-4 w-4" />Agendar seguimiento
          </button>
          <Link to="/requerimientos" state={regreso} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="shrink-0 h-4 w-4" />Nueva oferta
          </Link>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card">
        <div role="group" aria-label="Filtrar actividades" className="flex overflow-x-auto border-b border-border px-2">
          {VISTAS.map(({ valor, nombre, ayuda, grupos }) => {
            const activo = !buscando && vista.valor === valor;
            return (
              <button
                key={valor}
                type="button"
                title={ayuda}
                aria-pressed={activo}
                onClick={() => cambiarFiltro({ ver: valor, buscar: "", abierta: "" })}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium ${activo ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              >
                {nombre}
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{cargando ? "–" : total(grupos)}</span>
                {valor === "hoy" && atrasadas > 0 && <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">{atrasadas} {atrasadas === 1 ? "atrasada" : "atrasadas"}</span>}
              </button>
            );
          })}
        </div>

        {error ? (
          <div className="flex flex-col items-center gap-3 px-5 py-12 text-center text-sm">
            <span role="alert" className="text-destructive">No se pudo cargar la agenda.</span>
            <Boton onClick={recargar}>Reintentar</Boton>
          </div>
        ) : (
          <TablaCliente
            columnas={["Cuándo", "Cliente y oferta", "Con quién hablar", terminadas ? "Resultado" : "Qué toca hacer", ""]}
            items={filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)}
            cargando={cargando}
            porPagina={POR_PAGINA}
            placeholder="Buscar en toda la agenda"
            servidor={{ total: filtradas.length, pagina, onPagina: setPagina, busqueda, onBusqueda: (texto) => cambiarFiltro({ buscar: texto, ver: vista.valor }), filtrado: true }}
            vacio={null}
            sinResultados={buscando ? `No hay resultados para «${busqueda.trim()}».` : (
              <span className="flex flex-col items-center gap-3">
                {vista.vacio}
                {!terminadas && <Boton onClick={() => setCreando(true)}>Agendar seguimiento</Boton>}
              </span>
            )}
            filtros={tieneMias && (
              <div role="group" aria-label="Ver los clientes de" className="flex rounded-lg border border-border p-0.5">
                {[{ mias: true, nombre: "Mis clientes" }, { mias: false, nombre: "Todos" }].map((item) => (
                  <button
                    key={item.nombre}
                    type="button"
                    aria-pressed={soloMias === item.mias}
                    onClick={() => cambiarFiltro({ vista: item.mias ? "" : "todas" })}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${soloMias === item.mias ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}
                  >
                    {item.nombre}
                  </button>
                ))}
              </div>
            )}
            fila={(item) => (
              <>
                <Cuando item={item} ahora={ahora} buscando={buscando} />
                {item.oferta ? (
                  <CeldasOferta
                    item={item} ahora={ahora} verEjecutivo={verEjecutivo} pendientes={pendientesDe(item.oferta)}
                    onAbrir={() => cambiarFiltro({ abierta: String(item.oferta.id), ver: vista.valor })}
                    onContacto={() => setVentana({ tipo: "contacto", item })}
                    onSeguimiento={() => setVentana({ tipo: "pedido", oferta: item.oferta })}
                  />
                ) : (
                  <CeldasActividad
                    item={item} verEjecutivo={verEjecutivo}
                    onContacto={() => setVentana({ tipo: "contacto", item })}
                    onEditar={() => setVentana({ tipo: "editar", actividad: item.actividad })}
                    onCancelada={() => setVentana({ tipo: "cancelada", actividad: item.actividad })}
                  />
                )}
              </>
            )}
          />
        )}
      </section>

      {itemAbierto?.oferta && (
        <DetalleSeguimientoModal
          oferta={itemAbierto.oferta}
          pendientes={pendientesDe(itemAbierto.oferta)}
          ahora={ahora}
          onClose={() => cambiarFiltro({ abierta: "" })}
          onEditar={(actividad) => setVentana({ tipo: "editar", actividad })}
          onCancelada={(actividad) => setVentana({ tipo: "cancelada", actividad })}
          acciones={<>
            <Link to={enlaceOferta(itemAbierto.oferta)} state={regreso} className={SECUNDARIO}>Ver oferta</Link>
            {puedeContactar(itemAbierto.oferta) && <button type="button" onClick={() => setVentana({ tipo: "contacto", item: itemAbierto })} className={PRIMARIO}><PhoneCall className="h-3.5 w-3.5 shrink-0" />Registrar contacto</button>}
          </>}
        />
      )}
      <NuevaActividadModal
        open={creando || ventana?.tipo === "editar" || ventana?.tipo === "pedido"}
        cuentaComercialInicial={ventana?.tipo === "pedido" ? ventana.oferta.cuenta_comercial : undefined}
        ofertaInicial={ventana?.tipo === "pedido" ? ventana.oferta.id : undefined}
        actividad={ventana?.tipo === "editar" ? ventana.actividad : undefined}
        onClose={() => { setCreando(false); setVentana(null); }}
        onSuccess={(realizada) => setAviso({
          title: ventana?.tipo === "editar" ? "Cambios guardados" : realizada ? "Quedó registrada" : "Quedó agendada",
        })}
      />
      {ventana?.tipo === "contacto" && (
        <ContactoModal
          titulo={ventana.item.oferta ? `${ventana.item.oferta.cliente} · ${ventana.item.oferta.numero}` : ventana.item.actividad.descripcion}
          solicitud={ventana.item.oferta?.solicitud} actividad={ventana.item.actividad?.id}
          onClose={() => setVentana(null)}
          onGuardado={(proximo) => setAviso({
            title: "Contacto registrado",
            description: proximo ? `Próximo contacto: ${nombreDelDia(proximo, new Date()).toLowerCase()}, ${horaDe(proximo)}` : undefined,
          })}
        />
      )}
      {ventana?.tipo === "cancelada" && <AvisoCancelada actividad={ventana.actividad} onClose={() => setVentana(null)} />}
      {aviso && <Toast open segundos={4} {...aviso} onClose={() => setAviso(null)} />}
    </div>
  );
}

const textoAtraso = (dias: number) => `${dias} ${dias === 1 ? "día" : "días"} de atraso`;
const enlaceOferta = ({ solicitud, version }: OfertaNegociacion) => `/requerimientos/${solicitud}${version ? `?version=${version.id}` : ""}`;
const puedeContactar = (oferta: OfertaNegociacion) => oferta.turno !== "terminada" && oferta.gestiona;

const CELDA = "px-4 py-3 align-middle";
const PRIMARIO = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90";
const SECUNDARIO = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary";
const ICONO = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground";

/** Al buscar se mezcla todo, y en lo terminado una actividad no tiene otra señal de cómo acabó. */
function etiquetaDe({ grupo, actividad }: ItemAgenda, buscando: boolean): string {
  if (TERMINADAS.has(grupo)) return actividad ? (grupo === "completadas" ? "Completada" : "Cancelada") : buscando ? "Terminada" : "";
  return buscando && grupo === "proximas" ? "Próxima" : "";
}

function Cuando({ item, ahora, buscando }: { item: ItemAgenda; ahora: Date; buscando: boolean }) {
  const { fecha } = item;
  if (item.enEspera) return (
    <td className={`${CELDA} whitespace-nowrap`}>
      <span className="block font-medium">Sin fecha</span>
      <span className="text-xs text-muted-foreground">Depende de Producción</span>
    </td>
  );
  const atraso = item.grupo === "atrasadas" ? diasEntre(fecha, ahora) : 0;
  const etiqueta = etiquetaDe(item, buscando);
  return (
    <td className={`${CELDA} whitespace-nowrap`}>
      <span className="block font-medium">{diaCorto(fecha, ahora)}, {horaDe(fecha)}</span>
      {atraso > 0 ? <span className="text-xs font-medium text-destructive">{textoAtraso(atraso)}</span>
        : item.grupo === "hoy" && fecha < ahora ? <span className="text-xs font-medium text-amber-600">Ya pasó la hora</span>
          : etiqueta && <span className="text-xs text-muted-foreground">{etiqueta}</span>}
    </td>
  );
}

/** El teléfono a la vista: se puede llamar o escribir sin abrir la ficha. */
function Contacto({ cliente }: { cliente?: CuentaComercial }) {
  if (!cliente) return <td className={CELDA}>—</td>;
  const { nombre, telefono } = contactoParaLlamar(cliente);
  const whatsapp = enlaceWhatsApp(telefono);
  return (
    <td className={CELDA}>
      <span className="block break-words">{nombre || (telefono ? "Empresa" : "Sin contacto")}</span>
      {telefono ? (
        <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap">
          <a href={`tel:${telefono.replace(/\s/g, "")}`} title="Llamar" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"><Phone className="h-3.5 w-3.5 shrink-0" />{telefono}</a>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" title="Escribir por WhatsApp" aria-label={`Escribir por WhatsApp a ${nombre || getClientName(cliente)}`} className="rounded-md p-1.5 text-emerald-600 hover:bg-secondary"><MessageCircle className="h-4 w-4" /></a>}
        </span>
      ) : cliente.puede_editar && <Link to={`/clientes/${cliente.id}?seccion=contactos`} className="text-xs font-medium text-primary hover:underline">Agregar teléfono</Link>}
    </td>
  );
}

const Etiqueta = ({ color, children }: { color: string; children: ReactNode }) => (
  <span className={`mb-1 inline-block rounded-xl px-2.5 py-0.5 text-xs font-medium ${color}`}>{children}</span>
);

function CeldasOferta({ item, ahora, pendientes, verEjecutivo, onAbrir, onContacto, onSeguimiento }: {
  item: ItemAgenda & { oferta: OfertaNegociacion };
  ahora: Date;
  pendientes: ActividadComercial[];
  verEjecutivo: boolean;
  onAbrir: () => void;
  onContacto: () => void;
  onSeguimiento: () => void;
}) {
  const { oferta, cliente } = item;
  const { version, cierre, pedido, proximo } = oferta;
  const regreso = useEstadoRegreso();
  const activa = oferta.turno !== "terminada";
  const color = oferta.situacion === "aceptada" ? "bg-emerald-500/20" : oferta.turno === "cliente" ? "bg-sky-500/15" : "bg-amber-500/20";
  // En borrador se corrige en la misma oferta; si ya se envió, allí se prepara otra versión.
  const porEnviar = oferta.situacion === "por_enviar" || oferta.situacion === "cambio_pedido" || oferta.situacion === "reabierta";
  const cuando = (fecha: string) => `${diaCorto(new Date(fecha), ahora).toLowerCase()} a las ${horaDe(new Date(fecha))}`;
  // Mientras espera a Producción, contactar al cliente es opcional.
  const contactoSecundario = porEnviar || oferta.situacion === "en_revision";
  const otras = proximo ? pendientes.length - 1 : pendientes.length;

  return (
    <>
      <td className={CELDA}>
        <Link to={`/clientes/${oferta.cuenta_comercial}`} className="break-words font-medium hover:text-primary hover:underline">{oferta.cliente}</Link>
        <p className="mt-0.5 text-xs text-muted-foreground">
          <Link to={enlaceOferta(oferta)} state={regreso} className="font-medium text-primary hover:underline">{oferta.numero}</Link>
          {version && ` · V${version.numero} · ${dinero(version.moneda, version.total)}`}
          {verEjecutivo && ` · ${oferta.ejecutivo || "Sin asignar"}`}
        </p>
        <p className="mt-0.5 line-clamp-1 max-w-72 text-xs text-muted-foreground" title={oferta.descripcion}>{oferta.descripcion}</p>
      </td>
      <Contacto cliente={cliente} />
      <td className={CELDA}>
        {cierre ? <div className="mb-1"><MotivoCierre cierre={cierre} oferta={oferta.numero} /></div>
          : <Etiqueta color={color}>{resumenDe(oferta, ahora)}</Etiqueta>}
        {activa ? <>
          <p>{contactoSecundario ? tareaDe(oferta) : proximo?.descripcion || tareaDe(oferta)}</p>
          {/* Solo si «Cuándo» muestra otra fecha: la del cierre automático. */}
          {proximo && !item.enEspera && new Date(proximo.fecha).getTime() !== item.fecha.getTime() && <p className="mt-0.5 text-xs text-muted-foreground">Próximo contacto: {cuando(proximo.fecha)}</p>}
          {oferta.vence && <p className={`mt-0.5 text-xs ${urgente(oferta, ahora) ? "font-medium text-destructive" : "text-muted-foreground"}`}>
            {new Date(oferta.vence) <= ahora ? "Se cierra sola en cualquier momento" : `Se cierra sola ${cuando(oferta.vence)}`}
          </p>}
          {otras > 0 && <button type="button" onClick={onAbrir} className="mt-0.5 text-xs font-medium text-primary hover:underline">+{otras} {otras === 1 ? "actividad más" : "actividades más"}</button>}
        </> : pedido ? <Link to={`/pedido?pedido=${pedido.id}`} className="block w-fit font-medium text-primary hover:underline">Ver pedido {pedido.numero}</Link>
          : <p>{cierre?.motivo}</p>}
      </td>
      <td className={`${CELDA} text-right`}>
        <div className="flex items-center justify-end gap-1">
          {puedeContactar(oferta) && (contactoSecundario ? <>
            {porEnviar && <Link to={enlaceOferta(oferta)} state={regreso} className={PRIMARIO}>Preparar y enviar</Link>}
            <button type="button" onClick={onContacto} title="Registrar contacto" aria-label="Registrar contacto" className={ICONO}><PhoneCall className="h-4 w-4" /></button>
          </> : <button type="button" onClick={onContacto} className={PRIMARIO}><PhoneCall className="h-3.5 w-3.5 shrink-0" />Registrar contacto</button>)}
          {pedido && oferta.gestiona && <button type="button" onClick={onSeguimiento} className={SECUNDARIO}><CalendarClock className="h-3.5 w-3.5 shrink-0" />Agendar seguimiento</button>}
          <button type="button" onClick={onAbrir} title="Ver conversación" aria-label={`Ver conversación de ${oferta.numero}`} className={ICONO}><MessagesSquare className="h-4 w-4" /></button>
        </div>
      </td>
    </>
  );
}

function CeldasActividad({ item, verEjecutivo, onContacto, onEditar, onCancelada }: {
  item: ItemAgenda & { actividad: ActividadComercial };
  verEjecutivo: boolean;
  onContacto: () => void;
  onEditar: () => void;
  onCancelada: () => void;
}) {
  const { actividad, cliente, grupo, sobre } = item;
  const regreso = useEstadoRegreso();
  const Icono = getActividadIcon(actividad.tipo);
  const pendiente = !TERMINADAS.has(grupo);

  return (
    <>
      <td className={CELDA}>
        <Link to={`/clientes/${actividad.cuenta_comercial}`} className="break-words font-medium hover:text-primary hover:underline">{cliente ? getClientName(cliente) : "Cliente"}</Link>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {sobre?.pedido ? <Link to={`/pedido?pedido=${sobre.pedido.id}`} className="font-medium text-primary hover:underline">Pedido {sobre.pedido.numero}</Link>
            : sobre ? <Link to={enlaceOferta(sobre)} state={regreso} className="font-medium text-primary hover:underline">{sobre.numero}</Link>
              : "Sin oferta"}
          {pendiente && !sobre && cliente?.puede_editar && <> · <Link to={`/requerimientos/?cliente=${actividad.cuenta_comercial}`} state={regreso} className="font-medium text-primary hover:underline">Crear oferta</Link></>}
          {verEjecutivo && ` · ${cliente?.ejecutivo_nombre || "Sin asignar"}`}
        </p>
      </td>
      <Contacto cliente={cliente} />
      <td className={CELDA}>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icono className="h-3.5 w-3.5 shrink-0" />{getActividadTipoLabel(actividad.tipo)}</p>
        <p className="mt-0.5 break-words">{actividad.descripcion}</p>
        {!pendiente && actividad.resultado && <p className="mt-0.5 break-words text-xs text-muted-foreground">Resultado: {actividad.resultado}</p>}
      </td>
      <td className={`${CELDA} text-right`}>
        {cliente?.puede_editar && (
          <div className="flex items-center justify-end gap-1">
            {pendiente && <button type="button" onClick={onContacto} className={PRIMARIO}><PhoneCall className="h-3.5 w-3.5 shrink-0" />Registrar contacto</button>}
            <ActividadMenu actividad={actividad} sinAccionesPrincipales onEdit={onEditar} onCancelada={onCancelada} />
          </div>
        )}
      </td>
    </>
  );
}

function Boton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary">
      {children}
    </button>
  );
}
