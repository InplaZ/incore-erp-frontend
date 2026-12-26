import { useState } from "react";
import { CalendarClock, Check, MessageCircle, PhoneMissed, StickyNote, X } from "lucide-react";

import { aCampo } from "../../agenda.model";
import { useRegistrarContacto } from "../../comercial.hooks";
import type { ResultadoContacto } from "../../comercial.types";
import CampoFechaRapida from "../actividades/CampoFechaRapida";

const MEDIOS = [
  { valor: "telefono", nombre: "Llamada" }, { valor: "whatsapp", nombre: "WhatsApp" },
  { valor: "email", nombre: "Correo" }, { valor: "presencial", nombre: "En persona" },
];
const OPCIONES: { valor: ResultadoContacto; nombre: string; detalle: string; icono: typeof Check }[] = [
  { valor: "no_contesto", nombre: "No contestó", detalle: "Vuelve a aparecer el siguiente día hábil", icono: PhoneMissed },
  { valor: "pensando", nombre: "Lo está pensando", detalle: "Vuelve a aparecer en 2 días hábiles", icono: MessageCircle },
  { valor: "otro_dia", nombre: "Hablar otro día", detalle: "Elige la fecha acordada", icono: CalendarClock },
];
const NOTA: (typeof OPCIONES)[number] = { valor: "nota", nombre: "Solo guardar la nota", detalle: "No cambia la fecha del próximo contacto", icono: StickyNote };
const LISTO: (typeof OPCIONES)[number] = { valor: "listo", nombre: "Listo", detalle: "Ya no hace falta volver a contactarlo", icono: Check };

/** Qué pasó al contactar al cliente. Con un toque se guarda y se programa el siguiente contacto. */
export default function ContactoModal({ titulo, solicitud, actividad, onClose, onGuardado }: {
  titulo: string;
  /** Una de las dos: la oferta que se sigue, o la actividad si todavía no hay oferta. */
  solicitud?: number;
  actividad?: number;
  onClose: () => void;
  onGuardado: (proximo: Date | null) => void;
}) {
  const registrar = useRegistrarContacto();
  const [medio, setMedio] = useState("telefono");
  const [detalle, setDetalle] = useState("");
  const [eligiendoFecha, setEligiendoFecha] = useState(false);
  const [fecha, setFecha] = useState(() => aCampo(new Date(Date.now() + 86_400_000)));
  const [error, setError] = useState("");

  const guardar = async (resultado: ResultadoContacto) => {
    setError("");
    try {
      const { proximo } = await registrar.mutateAsync({
        solicitud, actividad,
        datos: { resultado, medio, detalle: detalle.trim(), ...(resultado === "otro_dia" && { fecha: new Date(fecha).toISOString() }) },
      });
      onGuardado(proximo ? new Date(proximo) : null);
      onClose();
    } catch (e) {
      const data = (e as { response?: { data?: { detail?: string } } })?.response?.data;
      setError(data?.detail || (e instanceof Error ? e.message : "No se pudo guardar. Inténtalo nuevamente."));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5">
      <section role="dialog" aria-modal="true" aria-labelledby="contacto-titulo" className="flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="contacto-titulo" className="text-base font-bold text-foreground">¿Qué pasó con el cliente?</h2>
            <p className="mt-0.5 break-words text-sm text-muted-foreground">{titulo}</p>
          </div>
          <button type="button" aria-label="Cerrar" onClick={onClose} disabled={registrar.isPending} className="rounded p-1.5 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button>
        </header>
        {error && <p role="alert" className="mx-5 mt-4 shrink-0 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
        <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4">
          <div role="group" aria-label="Medio" className="flex flex-wrap gap-1.5">
            {MEDIOS.map((item) => (
              <button
                key={item.valor} type="button" aria-pressed={medio === item.valor} onClick={() => setMedio(item.valor)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${medio === item.valor
                  ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary"}`}
              >{item.nombre}</button>
            ))}
          </div>
          <div>
            <label htmlFor="contacto-detalle" className="mb-1 block text-sm font-medium text-foreground">Nota (opcional)</label>
            <textarea
              id="contacto-detalle" rows={2} value={detalle} disabled={registrar.isPending} onChange={(event) => setDetalle(event.target.value)}
              placeholder="Ej. Consultará con su socio"
              className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <div className="grid gap-2">
            {[...OPCIONES, solicitud ? NOTA : LISTO].map(({ valor, nombre, detalle: ayuda, icono: Icono }) => (
              <button
                key={valor} type="button" disabled={registrar.isPending || (valor === "nota" && !detalle.trim())}
                aria-expanded={valor === "otro_dia" ? eligiendoFecha : undefined}
                onClick={() => (valor === "otro_dia" ? setEligiendoFecha((actual) => !actual) : void guardar(valor))}
                className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-left hover:border-primary/50 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icono className="h-4 w-4" /></span>
                <span><span className="block text-sm font-semibold text-foreground">{nombre}</span><span className="block text-xs text-muted-foreground">{ayuda}</span></span>
              </button>
            ))}
          </div>
          {eligiendoFecha && (
            <div className="space-y-3 rounded-lg border border-border p-3">
              <CampoFechaRapida id="contacto-fecha" etiqueta="¿Cuándo?" valor={fecha} onCambio={setFecha} disabled={registrar.isPending} />
              <button type="button" onClick={() => void guardar("otro_dia")} disabled={registrar.isPending || !fecha} className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">Guardar fecha</button>
            </div>
          )}
          {solicitud && <p className="text-xs text-muted-foreground">Si aceptó, rechazó o pidió un cambio, regístralo en la oferta: aquí aparecerá solo.</p>}
        </div>
      </section>
    </div>
  );
}
