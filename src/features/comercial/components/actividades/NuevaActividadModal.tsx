import { useMemo, useState } from "react";

import { aCampo, esRechazo, TIPOS_ACTIVIDAD } from "../../agenda.model";
import {
  useCotizaciones,
  useCreateActividadComercial,
  useCuentasComerciales,
  useSolicitudesComerciales,
  useUpdateActividadComercial,
} from "../../comercial.hooks";
import type { ActividadComercial, TipoActividad } from "../../comercial.types";
import { getClientName } from "../../utils/comercial.formatters";
import CampoFechaRapida from "./CampoFechaRapida";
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
  cotizacionVersionInicial?: number;
}

const control = "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-secondary disabled:opacity-70";
const area = "w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15";
const etiqueta = "mb-1 block text-xs font-semibold text-muted-foreground";

/** Agenda algo por hacer o registra algo que ya se hizo. Al cerrarse se desmonta y olvida lo escrito. */
export default function NuevaActividadModal({ open, ...props }: NuevaActividadModalProps) {
  return open ? <Formulario key={props.actividad?.id ?? "nueva"} {...props} /> : null;
}

function Formulario({
  onClose, onSuccess, actividad, cuentaComercialInicial, solicitudInicial, cotizacionVersionInicial,
}: Omit<NuevaActividadModalProps, "open">) {
  const crear = useCreateActividadComercial();
  const actualizar = useUpdateActividadComercial();
  const { data: clientes = [], isLoading: cargandoClientes } = useCuentasComerciales();
  const { data: solicitudes = [] } = useSolicitudesComerciales({ page_size: 1000 });
  const { data: cotizaciones } = useCotizaciones({ page_size: 1000 });

  const [realizada, setRealizada] = useState(actividad?.estado === "completada");
  const [cliente, setCliente] = useState<number | "">(actividad?.cuenta_comercial ?? cuentaComercialInicial ?? "");
  const [tipo, setTipo] = useState<TipoActividad>(actividad?.tipo ?? "llamada");
  const [descripcion, setDescripcion] = useState(actividad?.descripcion ?? "");
  const [privadas, setPrivadas] = useState(actividad?.observaciones_privadas ?? "");
  const [resultado, setResultado] = useState(actividad?.resultado ?? "");
  const [fecha, setFecha] = useState(actividad ? aCampo(new Date(actividad.fecha_programada)) : "");
  const [fechaRealizada, setFechaRealizada] = useState(() => aCampo(new Date()));
  const [proxima, setProxima] = useState<string | null>(null);
  const [ofertas, setOfertas] = useState<number[]>(actividad?.cotizaciones_relacionadas ?? []);
  const [rechazo, setRechazo] = useState(SIN_RECHAZO);
  const [error, setError] = useState("");

  const { cargando: cargandoOferta, sePuede } = useOfertaPorRechazar(solicitudInicial);
  const rechaza = !actividad && realizada && esRechazo(resultado) && sePuede;
  const guardando = crear.isPending || actualizar.isPending;
  const desdeOferta = Boolean(cotizacionVersionInicial);
  // Solo se registran actividades de los clientes que uno gestiona.
  const elegibles = useMemo(
    () => clientes.filter((item) => item.id === cliente || (item.puede_editar && item.estado !== "inactivo"))
      .sort((a, b) => getClientName(a).localeCompare(getClientName(b), "es")),
    [clientes, cliente],
  );
  const ofertasCliente = useMemo(() => {
    const propias = new Set(solicitudes.filter((item) => item.cuenta_comercial === cliente).map((item) => item.id));
    return (cotizaciones?.results ?? []).filter((item) => propias.has(item.solicitud_comercial));
  }, [cliente, cotizaciones, solicitudes]);

  const guardar = async () => {
    if (!cliente) return;
    setError("");
    const comunes = {
      cuenta_comercial: cliente,
      tipo,
      descripcion: descripcion.trim(),
      observaciones_privadas: privadas.trim(),
      cotizaciones_relacionadas: ofertas,
    };
    try {
      if (actividad) {
        await actualizar.mutateAsync({
          id: actividad.id,
          data: {
            ...comunes,
            ...(realizada ? { resultado: resultado.trim() } : { fecha_programada: new Date(fecha).toISOString() }),
          },
        });
      } else {
        await crear.mutateAsync({
          ...comunes,
          solicitud_comercial: solicitudInicial ?? null,
          cotizacion_version: cotizacionVersionInicial ?? null,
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
      titulo={actividad ? "Editar actividad" : "Nueva actividad"}
      guardar={actividad ? "Guardar cambios" : rechaza ? "Registrar y rechazar oferta" : realizada ? "Registrar" : "Agendar"}
      guardando={guardando}
      bloqueado={!cliente || !descripcion.trim() || (realizada ? !resultado.trim() : !fecha)
        || (realizada && esRechazo(resultado) && cargandoOferta) || (rechaza && rechazoIncompleto(rechazo))}
      error={error}
      onClose={onClose}
      onSubmit={() => void guardar()}
    >
      {!actividad && (
        <div role="group" aria-label="¿Ya se realizó?" className="grid grid-cols-2 gap-2">
          {[{ valor: false, titulo: "Por hacer", detalle: "Se agenda para después" }, { valor: true, titulo: "Ya se realizó", detalle: "Queda en el historial" }].map((opcion) => (
            <button
              key={opcion.titulo}
              type="button"
              aria-pressed={realizada === opcion.valor}
              onClick={() => setRealizada(opcion.valor)}
              disabled={guardando}
              className={`rounded-lg border px-3 py-2 text-left ${realizada === opcion.valor
                ? "border-primary bg-primary/10 ring-1 ring-primary"
                : "border-border hover:bg-secondary"}`}
            >
              <span className="block text-sm font-semibold text-foreground">{opcion.titulo}</span>
              <span className="block text-xs text-muted-foreground">{opcion.detalle}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={etiqueta} htmlFor="actividad-cliente">Cliente</label>
          <select
            id="actividad-cliente"
            value={cliente}
            onChange={(event) => { setCliente(event.target.value ? Number(event.target.value) : ""); setOfertas([]); }}
            disabled={cargandoClientes || guardando || Boolean(cuentaComercialInicial)}
            className={control}
            required
          >
            <option value="">{cargandoClientes ? "Cargando clientes…" : "Selecciona un cliente"}</option>
            {elegibles.map((item) => <option key={item.id} value={item.id}>{getClientName(item)}</option>)}
          </select>
        </div>
        <div>
          <label className={etiqueta} htmlFor="actividad-tipo">Tipo</label>
          <select id="actividad-tipo" value={tipo} onChange={(event) => setTipo(event.target.value as TipoActividad)} disabled={guardando} className={control}>
            {TIPOS_ACTIVIDAD.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className={etiqueta} htmlFor="actividad-descripcion">{realizada ? "¿Qué ocurrió?" : "¿Qué hay que hacer?"}</label>
        <textarea
          id="actividad-descripcion"
          value={descripcion}
          onChange={(event) => setDescripcion(event.target.value)}
          placeholder={realizada ? "Ej. Hablé con compras, piden ajustar el precio" : "Ej. Llamar para confirmar si recibió la oferta"}
          rows={2}
          disabled={guardando}
          required
          className={area}
        />
      </div>

      {!realizada ? (
        <CampoFechaRapida id="actividad-fecha" etiqueta="¿Cuándo?" valor={fecha} onCambio={setFecha} disabled={guardando} />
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
          <CamposResultado resultado={resultado} onResultado={setResultado} proxima={proxima} onProxima={setProxima} solicitudId={solicitudInicial} rechazo={rechazo} onRechazo={setRechazo} disabled={guardando} />
        </>
      )}

      {!desdeOferta && ofertasCliente.length > 0 && (
        <fieldset>
          <legend className={etiqueta}>Ofertas relacionadas (opcional)</legend>
          <div className="flex max-h-28 flex-wrap gap-x-4 gap-y-1 overflow-y-auto rounded-lg bg-secondary/40 p-2.5">
            {ofertasCliente.map((oferta) => (
              <label key={oferta.id} className="flex items-center gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={ofertas.includes(oferta.id)}
                  onChange={() => setOfertas((actuales) => actuales.includes(oferta.id) ? actuales.filter((id) => id !== oferta.id) : [...actuales, oferta.id])}
                  disabled={guardando}
                  className="accent-primary"
                />
                {oferta.numero}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label className={etiqueta} htmlFor="actividad-privadas">Notas internas (opcional, no salen en la oferta)</label>
        <textarea id="actividad-privadas" value={privadas} onChange={(event) => setPrivadas(event.target.value)} rows={2} disabled={guardando} className={area} />
      </div>
    </VentanaActividad>
  );
}
