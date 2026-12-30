import { useState, type MouseEvent } from "react";

import { aCampo, diasRapidos, HORAS_RAPIDAS } from "../../agenda.model";

const control = "h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:w-44";
const subtitulo = "mb-1 block text-xs font-semibold text-muted-foreground";

/** Tocar cualquier parte del campo abre el calendario o el reloj, no solo el ícono. */
const abrirSelector = ({ currentTarget }: MouseEvent<HTMLInputElement>) => {
  try { currentTarget.showPicker?.(); } catch { /* El navegador no lo permite: se escribe a mano. */ }
};

function Atajo({ texto, elegida, disabled, onClick }: { texto: string; elegida: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      disabled={disabled}
      onClick={onClick}
      className={`h-9 rounded-lg border px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 ${elegida
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border text-foreground hover:bg-secondary"}`}
    >
      {texto}
    </button>
  );
}

/** Día y hora se eligen por separado. Avisa el valor cuando están los dos; si falta uno, "". */
export default function CampoFechaRapida({ id, etiqueta, valor, onCambio, disabled }: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambio: (valor: string) => void;
  disabled?: boolean;
}) {
  const [{ dia, hora }, setPartes] = useState(() => {
    const [dia = "", hora = ""] = valor.split("T");
    return { dia, hora };
  });
  const cambiar = (nuevas: { dia: string; hora: string }) => {
    setPartes(nuevas);
    onCambio(nuevas.dia && nuevas.hora ? `${nuevas.dia}T${nuevas.hora}` : "");
  };
  const ahora = new Date();
  const [hoy, horaActual] = aCampo(ahora).split("T");

  return (
    <div role="group" aria-label={etiqueta} className="space-y-4">
      <div>
        <label htmlFor={id} className={subtitulo}>¿Qué día?</label>
        <div className="flex flex-wrap gap-1.5">
          {diasRapidos(ahora).map(({ nombre, fecha }) => {
            const valorDia = aCampo(fecha).split("T")[0];
            return <Atajo key={nombre} texto={nombre} elegida={dia === valorDia} disabled={disabled} onClick={() => cambiar({ dia: valorDia, hora })} />;
          })}
          <input id={id} type="date" value={dia} min={hoy} onClick={abrirSelector} onChange={(event) => cambiar({ dia: event.target.value, hora })} disabled={disabled} required className={control} />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-hora`} className={subtitulo}>¿A qué hora? <span className="font-normal">Toca una o escribe otra</span></label>
        <div className="flex flex-wrap gap-1.5">
          {HORAS_RAPIDAS.map((opcion) => (
            <Atajo key={opcion} texto={opcion.replace(/^0/, "")} elegida={hora === opcion} disabled={disabled || (dia === hoy && opcion < horaActual)} onClick={() => cambiar({ dia, hora: opcion })} />
          ))}
          <input id={`${id}-hora`} type="time" value={hora} min={dia === hoy ? horaActual : undefined} onClick={abrirSelector} onChange={(event) => cambiar({ dia, hora: event.target.value })} disabled={disabled} required className={control} />
        </div>
      </div>
    </div>
  );
}
