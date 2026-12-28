import type { ReactNode } from "react";

import { CONTROL, ETIQUETA } from "./estilos";

/** Etiqueta, control y su error. */
export function Campo({ id, etiqueta, error, children }: { id: string; etiqueta: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className={ETIQUETA} htmlFor={id}>{etiqueta}</label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

export function Lista<T extends string>({ id, opciones, valor, onCambio, vacia, disabled }: {
  id: string;
  opciones: Record<T, string>;
  valor: T | "";
  onCambio: (valor: T | "") => void;
  /** Texto de la opción sin elegir; si falta, siempre hay una elegida. */
  vacia?: string;
  disabled?: boolean;
}) {
  return (
    <select id={id} value={valor} onChange={(event) => onCambio(event.target.value as T | "")} disabled={disabled} className={CONTROL}>
      {vacia !== undefined && <option value="">{vacia}</option>}
      {(Object.entries(opciones) as [T, string][]).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
    </select>
  );
}
