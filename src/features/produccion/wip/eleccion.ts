/** Qué bobinas están marcadas. */
import { useState } from "react";

import { sumaBobinas } from "./wip.model";
import type { Bobina } from "./wip.types";

/** Empiezan todas marcadas, o ninguna si hay que señalar unas pocas. Si una deja de estar disponible, sale de la elección. */
export function useEleccion(bobinas: Bobina[], marcadas = true) {
  const [ids, setIds] = useState(() => (marcadas ? bobinas.map(b => b.id) : []));
  const elegidas = bobinas.filter(b => ids.includes(b.id));
  return { bobinas, elegidas, resto: bobinas.filter(b => !ids.includes(b.id)), kg: sumaBobinas(elegidas), setIds };
}
export type Eleccion = ReturnType<typeof useEleccion>;
