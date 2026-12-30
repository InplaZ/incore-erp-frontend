import { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { aCampo, esRechazo, TIPOS_ACTIVIDAD } from "../../agenda.model";
import {
  useCreateActividadComercial,
  useCuentasComerciales,
  useNegociaciones,
  useUpdateActividadComercial,
} from "../../comercial.hooks";
import type { ActividadComercial, TipoActividad } from "../../comercial.types";
import { resumenDe } from "../../negociacion.model";
import { getActividadIcon, getClientName } from "../../utils/comercial.formatters";
import BuscadorCliente from "../BuscadorCliente";
import CampoFechaHora from "./CampoFechaHora";
import { rechazoIncompleto, SIN_RECHAZO, useOfertaPorRechazar } from "./CampoRechazo";
import CamposResultado from "./CamposResultado";
import VentanaActividad from "./VentanaActividad";

interface NuevaActividadModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (realizada: boolean) => void;
  actividad?: ActividadComercial;
  cuentaComercialInicial?: number;
  solicitudInicial?: number;
  /** Oferta o pedido ya elegido al abrir. */
  ofertaInicial?: number;
  cotizacionVersionInicial?: number;
}

const control = "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-secondary disabled:opacity-70";
const area = "w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15";
const etiqueta = "mb-1 block text-xs font-semibold text-muted-foreground";

/**
 * Agenda una llamada, visita o reunión, o registra una que ya se hizo. Lo que pasa
 * con una oferta (envío, cambios, aceptación, rechazo) lo anota el sistema solo.
 * Al cerrarse se desmonta y olvida lo escrito.
 */
export default function NuevaActividadModal({ open, ...props }: NuevaActividadModalProps) {
  return open ? <Formulario key={props.actividad?.id ?? "nueva"} {...props} /> : null;
}

function Formulario({
  onClose, onSuccess, actividad, cuentaComercialInicial, solicitudInicial, ofertaInicial, cotizacionVersionInicial,
}: Omit<NuevaActividadModalProps, "open">) {
  const crear = useCreateActividadComercial();
  const actualizar = useUpdateActividadComercial();
  const { data: clientes = [], isLoading: cargandoClientes } = useCuentasComerciales();
  const { data: ofertas = [] } = useNegociaciones();
  const [ahora] = useState(() => new Date());

  const [realizada, setRealizada] = useState(actividad?.estado === "completada");
  const [cliente, setCliente] = useState<number | null>(actividad?.cuenta_comercial ?? cuentaComercialInicial ?? null);
  const [tipo, setTipo] = useState<TipoActividad>(actividad?.tipo ?? "llamada");
  const [descripcion, setDescripcion] = useState(actividad?.descripcion ?? "");
  const [privadas, setPrivadas] = useState(actividad?.observaciones_privadas ?? "");
  const [resultado, setResultado] = useState(actividad?.resultado ?? "");
  const [fecha, setFecha] = useState(actividad ? aCampo(new Date(actividad.fecha_programada)) : "");
  const [fechaRealizada, setFechaRealizada] = useState(() => aCampo(new Date()));
  const [proxima, setProxima] = useState<string | null>(null);
  /** undefined: todavía no se tocó y vale la que ya tenía la actividad. */
  const [ofertaElegida, setOfertaElegida] = useState<number | null | undefined>(ofertaInicial);
  const [conNotas, setConNotas] = useState(Boolean(actividad?.observaciones_privadas));
  const [rechazo, setRechazo] = useState(SIN_RECHAZO);
  const [error, setError] = useState("");

  const ofertaActual = actividad && ofertas.find((item) =>
    actividad.solicitud_comercial ? item.solicitud === actividad.solicitud_comercial : actividad.cotizaciones_relacionadas.includes(item.id));
  const oferta = ofertaElegida === undefined ? ofertaActual : ofertas.find((item) => item.id === ofertaElegida);
  const solicitud = solicitudInicial ?? oferta?.solicitud;
  const delCliente = ofertas.filter((item) => item.cuenta_comercial === cliente);
  const pedidosCliente = delCliente.filter((item) => item.pedido);
  const ofertasCliente = delCliente.filter((item) => !item.pedido && (item.turno !== "terminada" || item.id === oferta?.id));

  const { cargando: cargandoOferta, sePuede } = useOfertaPorRechazar(solicitud);
  const rechaza = !actividad && realizada && esRechazo(resultado) && sePuede;
  const guardando = crear.isPending || actualizar.isPending;
  // «Seguimiento» lo crea el sistema: solo se ofrece al editar uno.
  const tipos = TIPOS_ACTIVIDAD.filter((item) => item.value !== "seguimiento" || actividad?.tipo === "seguimiento");
  // Solo se registran actividades de los clientes que uno gestiona.
  const elegibles = useMemo(
    () => clientes.filter((item) => item.id === cliente || (item.puede_editar && item.estado !== "inactivo")),
    [clientes, cliente],
  );
  const clienteActual = clientes.find((item) => item.id === cliente);

  const guardar = async () => {
    if (!cliente) return;
    setError("");
    const comunes = {
      cuenta_comercial: cliente,
      tipo,
      descripcion: descripcion.trim(),
      observaciones_privadas: privadas.trim(),
    };
    const deLaOferta = {
      solicitud_comercial: oferta?.solicitud ?? null,
      cotizacion_version: oferta?.version?.id ?? null,
      cotizaciones_relacionadas: oferta ? [oferta.id] : [],
    };
    // Las que solo quedaron «relacionadas» se unen a su oferta al guardarlas.
    const cambiaOferta = ofertaElegida !== undefined || (oferta && oferta.solicitud !== actividad?.solicitud_comercial);
    try {
      if (actividad) {
        await actualizar.mutateAsync({
          id: actividad.id,
          data: {
            ...comunes,
            ...(cambiaOferta && deLaOferta),
            ...(realizada ? { resultado: resultado.trim() } : { fecha_programada: new Date(fecha).toISOString() }),
          },
        });
      } else {
        await crear.mutateAsync({
          ...comunes,
          ...(solicitudInicial ? { solicitud_comercial: solicitudInicial, cotizacion_version: cotizacionVersionInicial ?? null } : deLaOferta),
          estado: realizada ? "completada" : "pendiente",
          fecha_programada: new Date(realizada ? fechaRealizada : fecha).toISOString(),
          ...(realizada && {
            resultado: resultado.trim(),
            fecha_proxima: proxima ? new Date(proxima).toISOString() : null,
            ...(rechaza && rechazo.motivo && { motivo_rechazo: rechazo.motivo, detalle_rechazo: rechazo.detalle.trim() }),
          }),
        });
      }
      onSuccess?.(realizada);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la actividad. Verifica los datos e inténtalo nuevamente.");
    }
  };

  return (
    <VentanaActividad
      titulo={actividad ? "Editar actividad" : realizada ? "Registrar seguimiento" : "Agendar seguimiento"}
      guardar={actividad ? "Guardar cambios" : rechaza ? "Registrar y rechazar oferta" : realizada ? "Registrar" : "Agendar"}
      guardando={guardando}
      bloqueado={!cliente || !descripcion.trim() || (realizada ? !resultado.trim() : !fecha)
        || (realizada && esRechazo(resultado) && cargandoOferta) || (rechaza && rechazoIncompleto(rechazo))}
      error={error}
      onClose={onClose}
      onSubmit={() => void guardar()}
    >
      {actividad ? (
        // Al editar no se cambia de cliente: así no se pierde por error de quién era.
        <div>
          <p className={etiqueta}>Cliente</p>
          <p className="text-base font-semibold text-foreground">{clienteActual ? getClientName(clienteActual) : cargandoClientes ? "Cargando…" : "Cliente no disponible"}</p>
        </div>
      ) : !cuentaComercialInicial && (
        <div>
          <label className={etiqueta} htmlFor="actividad-cliente">Cliente</label>
          <BuscadorCliente id="actividad-cliente" clientes={elegibles} valor={cliente} cargando={cargandoClientes} disabled={guardando} onCambio={(id) => { setCliente(id); setOfertaElegida(null); }} />
        </div>
      )}

      <div role="group" aria-label="Tipo" className="flex flex-wrap gap-1.5">
        {tipos.map(({ value, label }) => {
          const Icono = getActividadIcon(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={tipo === value}
              onClick={() => setTipo(value)}
              disabled={guardando}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium ${tipo === value
                ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary"
                : "border-border text-foreground hover:bg-secondary"}`}
            >
              <Icono className="h-4 w-4 shrink-0" />{label}
            </button>
          );
        })}
      </div>

      <div>
        <label className={etiqueta} htmlFor="actividad-descripcion">{realizada ? "¿Qué ocurrió?" : "¿Qué hay que hacer?"}</label>
        <textarea
          id="actividad-descripcion"
          value={descripcion}
          onChange={(event) => setDescripcion(event.target.value)}
          placeholder={realizada ? "Ej. Hablé con compras, piden ajustar el precio" : "Ej. Avisar cómo va su pedido"}
          rows={2}
          disabled={guardando}
          required
          className={area}
        />
      </div>

      {!realizada ? (
        <CampoFechaHora id="actividad-fecha" etiqueta="¿Cuándo?" valor={fecha} onCambio={setFecha} disabled={guardando} />
      ) : actividad ? (
        <div>
          <label className={etiqueta} htmlFor="actividad-resultado-editado">Resultado</label>
          <input id="actividad-resultado-editado" value={resultado} onChange={(event) => setResultado(event.target.value)} disabled={guardando} required className={control} />
        </div>
      ) : (
        <>
          <div>
            <label className={etiqueta} htmlFor="actividad-fecha-realizada">¿Cuándo ocurrió?</label>
            <input id="actividad-fecha-realizada" type="datetime-local" value={fechaRealizada} max={aCampo(new Date())} onChange={(event) => setFechaRealizada(event.target.value)} disabled={guardando} required className={control} />
          </div>
          <CamposResultado resultado={resultado} onResultado={setResultado} proxima={proxima} onProxima={setProxima} solicitudId={solicitud} rechazo={rechazo} onRechazo={setRechazo} disabled={guardando} />
        </>
      )}

      {!solicitudInicial && ofertasCliente.length + pedidosCliente.length > 0 && (
        <div>
          <label className={etiqueta} htmlFor="actividad-oferta">¿Es por un pedido u oferta? (opcional)</label>
          <select id="actividad-oferta" value={oferta?.id ?? ""} onChange={(event) => setOfertaElegida(event.target.value ? Number(event.target.value) : null)} disabled={guardando} className={control}>
            <option value="">No, es sobre el cliente en general</option>
            {pedidosCliente.length > 0 && <optgroup label="Pedidos">
              {pedidosCliente.map((item) => <option key={item.id} value={item.id}>{item.pedido?.numero} · {item.descripcion}</option>)}
            </optgroup>}
            {ofertasCliente.length > 0 && <optgroup label="Ofertas">
              {ofertasCliente.map((item) => <option key={item.id} value={item.id}>{item.numero} · {resumenDe(item, ahora)}</option>)}
            </optgroup>}
          </select>
        </div>
      )}

      {conNotas && <div>
        <label className={etiqueta} htmlFor="actividad-privadas">Notas internas (opcional, no salen en la oferta)</label>
        <textarea id="actividad-privadas" value={privadas} onChange={(event) => setPrivadas(event.target.value)} rows={2} disabled={guardando} className={area} />
      </div>}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        {!conNotas && <button type="button" onClick={() => setConNotas(true)} className="inline-flex items-center gap-1 font-medium text-primary hover:underline"><Plus className="h-3.5 w-3.5" />Agregar nota interna</button>}
        {!actividad && (
          <span className="text-muted-foreground">
            {realizada ? "¿Todavía no la hiciste?" : "¿Ya la hiciste?"}{" "}
            <button type="button" onClick={() => setRealizada((actual) => !actual)} disabled={guardando} className="font-medium text-primary hover:underline">{realizada ? "Agéndala" : "Regístrala"}</button>
          </span>
        )}
      </div>
    </VentanaActividad>
  );
}
