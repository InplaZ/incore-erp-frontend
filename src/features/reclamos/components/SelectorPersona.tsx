import type { Persona } from "../reclamos.types";
import { CONTROL } from "./estilos";

export default function SelectorPersona({ id, personas, valor, onCambio, vacia, cargando, disabled }: {
  id: string;
  personas: Persona[];
  valor: number | null;
  onCambio: (valor: number | null) => void;
  vacia: string;
  cargando?: boolean;
  disabled?: boolean;
}) {
  return (
    <select id={id} value={valor ?? ""} onChange={(event) => onCambio(event.target.value ? Number(event.target.value) : null)} disabled={disabled || cargando} className={CONTROL}>
      <option value="">{cargando ? "Cargando personas…" : vacia}</option>
      {personas.map((persona) => <option key={persona.id} value={persona.id}>{[persona.nombre, persona.roles.join(", ")].filter(Boolean).join(" · ")}</option>)}
    </select>
  );
}
