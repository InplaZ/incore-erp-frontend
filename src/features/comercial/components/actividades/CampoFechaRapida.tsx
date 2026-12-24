import { aCampo, fechasRapidas } from "../../agenda.model";

/** Fecha y hora con atajos de un clic. */
export default function CampoFechaRapida({ id, etiqueta, valor, onCambio, disabled }: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambio: (valor: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-muted-foreground">{etiqueta}</label>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {fechasRapidas(new Date()).map(({ nombre, fecha }) => {
          const elegida = valor === aCampo(fecha);
          return (
            <button
              key={nombre}
              type="button"
              aria-pressed={elegida}
              disabled={disabled}
              onClick={() => onCambio(aCampo(fecha))}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${elegida
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-foreground hover:bg-secondary"}`}
            >
              {nombre}
            </button>
          );
        })}
      </div>
      <input
        id={id}
        type="datetime-local"
        value={valor}
        min={aCampo(new Date())}
        onChange={(event) => onCambio(event.target.value)}
        disabled={disabled}
        required
        className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
      />
    </div>
  );
}
