import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { esRechazo, RESULTADOS } from "../../agenda.model";
import { useEstadoRegreso } from "../../regreso";
import CampoFechaRapida from "./CampoFechaRapida";
import CampoRechazo, { ACEPTA, useOfertaPorRechazar, type Rechazo } from "./CampoRechazo";

/** Cómo terminó una actividad y si hace falta volver a contactar al cliente. */
export default function CamposResultado({ resultado, onResultado, proxima, onProxima, solicitudId, rechazo, onRechazo, disabled }: {
  resultado: string;
  onResultado: (valor: string) => void;
  /** null: no se programa otro seguimiento. */
  proxima: string | null;
  onProxima: (valor: string | null) => void;
  /** Oferta que se está siguiendo, si la hay. */
  solicitudId: number | null | undefined;
  rechazo: Rechazo;
  onRechazo: (valor: Rechazo) => void;
  disabled?: boolean;
}) {
  const regreso = useEstadoRegreso();
  const { cargando, sePuede } = useOfertaPorRechazar(solicitudId);
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="actividad-resultado" className="mb-1 block text-xs font-semibold text-muted-foreground">¿Cómo te fue?</label>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {RESULTADOS.map((opcion) => (
            <button
              key={opcion}
              type="button"
              aria-pressed={resultado === opcion}
              disabled={disabled}
              onClick={() => onResultado(opcion)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${resultado === opcion
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-foreground hover:bg-secondary"}`}
            >
              {opcion}
            </button>
          ))}
        </div>
        <input
          id="actividad-resultado"
          value={resultado}
          onChange={(event) => onResultado(event.target.value)}
          placeholder="Elige una opción o escribe el resultado"
          disabled={disabled}
          required
          className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
      </div>
      {solicitudId && esRechazo(resultado) && !cargando && (sePuede
        ? <CampoRechazo solicitudId={solicitudId} valor={rechazo} onCambio={onRechazo} disabled={disabled} />
        : <Nota>La oferta #{solicitudId} no está enviada o ya terminó: solo se guardará el resultado de esta actividad.</Nota>)}
      {solicitudId && resultado === ACEPTA && (
        <Nota>Para generar el pedido, registra la aceptación y su evidencia en la <Link to={`/requerimientos/${solicitudId}`} state={regreso} className="font-semibold text-primary hover:underline">oferta #{solicitudId}</Link>.</Nota>
      )}
      <div className="rounded-lg border border-border p-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            checked={proxima !== null}
            onChange={(event) => onProxima(event.target.checked ? "" : null)}
            disabled={disabled}
            className="h-4 w-4 accent-primary"
          />
          Agendar un próximo seguimiento
        </label>
        {proxima !== null && (
          <div className="mt-3">
            <CampoFechaRapida id="actividad-proxima" etiqueta="¿Cuándo?" valor={proxima} onCambio={onProxima} disabled={disabled} />
          </div>
        )}
      </div>
    </div>
  );
}

const Nota = ({ children }: { children: ReactNode }) => (
  <p className="rounded-lg bg-secondary/60 px-3 py-2.5 text-sm text-foreground">{children}</p>
);
