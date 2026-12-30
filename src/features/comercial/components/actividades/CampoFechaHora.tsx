import { useState, type MouseEvent } from "react";

import { aCampo } from "../../agenda.model";

const control = "h-11 w-full cursor-pointer rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const subtitulo = "mb-1 block text-xs font-semibold text-muted-foreground";

/** Tocar cualquier parte del campo abre el calendario o el reloj, no solo el ícono. */
const abrirSelector = ({ currentTarget }: MouseEvent<HTMLInputElement>) => {
  try { currentTarget.showPicker?.(); } catch { /* El navegador no lo permite: se escribe a mano. */ }
};

/** Día y hora se eligen por separado. Avisa el valor cuando están los dos; si falta uno, "". */
export default function CampoFechaHora({ id, etiqueta, valor, onCambio, disabled }: {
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
  const [hoy, horaActual] = aCampo(new Date()).split("T");

  return (
    <div role="group" aria-label={etiqueta} className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor={id} className={subtitulo}>¿Qué día?</label>
        <input id={id} type="date" value={dia} min={hoy} onClick={abrirSelector} onChange={(event) => cambiar({ dia: event.target.value, hora })} disabled={disabled} required className={control} />
      </div>
      <div>
        <label htmlFor={`${id}-hora`} className={subtitulo}>¿A qué hora?</label>
        <input id={`${id}-hora`} type="time" value={hora} min={dia === hoy ? horaActual : undefined} onClick={abrirSelector} onChange={(event) => cambiar({ dia, hora: event.target.value })} disabled={disabled} required className={control} />
      </div>
    </div>
  );
}
