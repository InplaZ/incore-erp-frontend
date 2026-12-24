import { useSolicitudComercial } from "../../comercial.hooks";
import type { MotivoRechazoCotizacion } from "../../comercial.types";

export const MOTIVOS_RECHAZO: { valor: Exclude<MotivoRechazoCotizacion, "sin_respuesta">; nombre: string }[] = [
  { valor: "precio", nombre: "Precio" },
  { valor: "competencia", nombre: "Eligió a la competencia" },
  { valor: "plazo", nombre: "Plazo de entrega" },
  { valor: "caracteristicas", nombre: "No cumple características" },
  { valor: "cancelacion_cliente", nombre: "El cliente canceló" },
  { valor: "otro", nombre: "Otro" },
];

export type Rechazo = { motivo: (typeof MOTIVOS_RECHAZO)[number]["valor"] | ""; detalle: string };
export const SIN_RECHAZO: Rechazo = { motivo: "", detalle: "" };
export const ACEPTA = "Acepta propuesta";

/** La oferta que se sigue, ¿fue enviada y sigue abierta? Solo así se puede rechazar. */
export function useOfertaPorRechazar(solicitudId: number | null | undefined) {
  const { data, isLoading } = useSolicitudComercial(solicitudId ?? 0);
  const vigente = [...(data?.productosCotizados ?? [])]
    .sort((a, b) => b.cotizacionVersion.id - a.cotizacionVersion.id)[0]?.cotizacionVersion;
  return { cargando: Boolean(solicitudId) && isLoading, sePuede: vigente?.estado === "enviada" };
}

/** «Otro» necesita explicación; los demás motivos se entienden solos. */
export const rechazoIncompleto = ({ motivo, detalle }: Rechazo) => !motivo || (motivo === "otro" && !detalle.trim());

export default function CampoRechazo({ solicitudId, valor, onCambio, disabled }: {
  solicitudId: number;
  valor: Rechazo;
  onCambio: (valor: Rechazo) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
      <p className="text-sm text-foreground"><strong>La oferta #{solicitudId} quedará como rechazada.</strong> ¿Por qué no la aceptó?</p>
      <div role="group" aria-label="Motivo del rechazo" className="flex flex-wrap gap-1.5">
        {MOTIVOS_RECHAZO.map(({ valor: motivo, nombre }) => (
          <button
            key={motivo}
            type="button"
            aria-pressed={valor.motivo === motivo}
            disabled={disabled}
            onClick={() => onCambio({ ...valor, motivo })}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${valor.motivo === motivo
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:bg-secondary"}`}
          >
            {nombre}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="actividad-detalle-rechazo" className="mb-1 block text-xs font-semibold text-muted-foreground">
          Detalle {valor.motivo === "otro" ? "(obligatorio)" : "(opcional)"}
        </label>
        <textarea
          id="actividad-detalle-rechazo"
          value={valor.detalle}
          onChange={(event) => onCambio({ ...valor, detalle: event.target.value })}
          placeholder="Ej. Consiguió 10% menos con otro proveedor"
          rows={2}
          disabled={disabled}
          className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
      </div>
    </div>
  );
}
