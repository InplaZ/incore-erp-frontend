import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock } from "lucide-react";

import { aCampo, TIPOS_ACTIVIDAD } from "@/features/comercial/agenda.model";
import type { TipoActividad } from "@/features/comercial/comercial.types";
import CampoFechaRapida from "@/features/comercial/components/actividades/CampoFechaRapida";
import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";
import { formatDateTime, getActividadTipoLabel } from "@/features/comercial/utils/comercial.formatters";

import { useAgendarPorReclamo } from "../reclamos.hooks";
import { erroresDe } from "../reclamos.model";
import type { Reclamo } from "../reclamos.types";
import { Campo, Lista } from "./controles";
import { AREA } from "./estilos";

// «Seguimiento» lo crea el sistema para las ofertas.
const TIPOS = Object.fromEntries(TIPOS_ACTIVIDAD.filter((item) => item.value !== "seguimiento").map((item) => [item.value, item.label])) as Record<TipoActividad, string>;

/** Llamadas o visitas por este reclamo. Se completan en Mi agenda, como las demás. */
export default function AgendaReclamo({ reclamo, onListo }: { reclamo: Reclamo; onListo: (texto: string) => void }) {
  const [agendando, setAgendando] = useState(false);
  const puede = reclamo.acciones_permitidas.includes("agendar");
  if (!puede && reclamo.actividades.length === 0) return null;
  return (
    <section className="rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <h2 className="text-base font-semibold text-foreground">Llamadas y visitas</h2>
        {puede && <button type="button" onClick={() => setAgendando(true)} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><CalendarClock className="h-4 w-4" />Agendar</button>}
      </header>
      {reclamo.actividades.length === 0 ? <p className="px-5 py-4 text-sm text-muted-foreground">Ninguna agendada.</p> : (
        <ul className="divide-y divide-border px-5 text-sm">
          {reclamo.actividades.map((item) => (
            <li key={item.id} className="py-3">
              <p className="break-words text-foreground">{item.descripcion.replace(`${reclamo.numero}: `, "")}</p>
              <p className="text-xs text-muted-foreground">{getActividadTipoLabel(item.tipo)} · {formatDateTime(item.fecha_programada)} · {item.estado_label}{item.resultado && `: ${item.resultado}`}</p>
            </li>
          ))}
        </ul>
      )}
      {puede && reclamo.actividades.length > 0 && <p className="border-t border-border px-5 py-3 text-sm"><Link to="/agenda" className="font-medium text-primary hover:underline">Ir a Mi agenda</Link></p>}
      {agendando && <Agendar reclamo={reclamo} onClose={() => setAgendando(false)} onListo={() => { setAgendando(false); onListo("Agregado a Mi agenda"); }} />}
    </section>
  );
}

function Agendar({ reclamo, onClose, onListo }: { reclamo: Reclamo; onClose: () => void; onListo: () => void }) {
  const agendar = useAgendarPorReclamo();
  const [tipo, setTipo] = useState<TipoActividad>("llamada");
  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(() => aCampo(new Date(Date.now() + 3_600_000)));
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<ReturnType<typeof erroresDe>>({ general: "", campos: {} });

  const guardar = async () => {
    setErrores({ general: "", campos: {} });
    setGuardando(true);
    try {
      await agendar(reclamo.id, { tipo, descripcion: descripcion.trim(), fecha_programada: new Date(fecha).toISOString() });
      onListo();
    } catch (error) {
      setErrores(erroresDe(error));
      setGuardando(false);
    }
  };

  return (
    <VentanaActividad titulo="Agendar llamada o visita" descripcion={`${reclamo.numero} · ${reclamo.cliente_nombre}. Aparecerá en Mi agenda.`} guardar="Agendar" guardando={guardando} bloqueado={!descripcion.trim() || !fecha} error={errores.general} onClose={onClose} onSubmit={() => void guardar()}>
      <Campo id="agendar-tipo" etiqueta="Tipo" error={errores.campos.tipo}>
        <Lista id="agendar-tipo" opciones={TIPOS} valor={tipo} onCambio={(valor) => valor && setTipo(valor)} disabled={guardando} />
      </Campo>
      <Campo id="agendar-descripcion" etiqueta="¿Qué hay que hacer?" error={errores.campos.descripcion}>
        <textarea id="agendar-descripcion" rows={2} maxLength={1000} value={descripcion} onChange={(event) => setDescripcion(event.target.value)} placeholder="Ej. Llamar para saber si recibió la reposición" disabled={guardando} className={AREA} />
      </Campo>
      <CampoFechaRapida id="agendar-fecha" etiqueta="¿Cuándo?" valor={fecha} onCambio={setFecha} disabled={guardando} />
      {errores.campos.fecha_programada && <p role="alert" className="text-xs font-medium text-destructive">{errores.campos.fecha_programada}</p>}
    </VentanaActividad>
  );
}
