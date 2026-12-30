import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { SECUNDARIO } from "./estilos";

/** Lo que se usa pocas veces, para que el paso principal quede claro. */
export default function MasOpciones({ opciones, derecha }: {
  opciones: { texto: string; onClick: () => void }[];
  /** En pantallas anchas el botón está al borde derecho: el menú se abre hacia adentro. */
  derecha?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  if (opciones.length === 0) return null;
  return (
    <div
      className="relative"
      onKeyDown={(event) => { if (event.key === "Escape") setAbierto(false); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setAbierto(false); }}
    >
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto((actual) => !actual)} className={SECUNDARIO}>Más opciones<ChevronDown aria-hidden className="h-4 w-4" /></button>
      {abierto && (
        // Safari no da el foco a los botones: sin esto, el menú se cerraría antes del clic.
        <ul tabIndex={-1} className={`absolute left-0 z-20 mt-1 min-w-64 rounded-lg border border-border bg-card py-1 shadow-lg outline-none ${derecha ? "lg:left-auto lg:right-0" : ""}`}>
          {opciones.map(({ texto, onClick }) => (
            <li key={texto}><button type="button" onClick={() => { setAbierto(false); onClick(); }} className="w-full px-4 py-2 text-left text-sm text-foreground hover:bg-secondary">{texto}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
