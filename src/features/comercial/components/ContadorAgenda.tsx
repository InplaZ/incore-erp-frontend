import { useAuthStore } from "@/app/store/auth.store";

import { esParaHoy, useAgenda } from "../agenda.hooks";

/** Cuántas cosas tiene la ejecutiva para hoy, junto a «Mi agenda» en el menú. */
export default function ContadorAgenda() {
  // Quien no registra actividades no tiene agenda: no se consulta por gusto.
  const puede = useAuthStore((state) => state.hasPermission("add_actividadcomercial"));
  return puede ? <Contador /> : null;
}

function Contador() {
  const { items } = useAgenda();
  const paraHoy = items.filter((item) => item.mia && esParaHoy(item));
  if (paraHoy.length === 0) return null;
  const atrasadas = paraHoy.filter((item) => item.grupo === "atrasadas").length;
  const texto = `${paraHoy.length} para hoy${atrasadas ? `, ${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}` : ""}`;
  return (
    <span title={texto} aria-label={texto} className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none ${atrasadas ? "bg-destructive text-white" : "bg-white/20 text-white"}`}>
      {paraHoy.length > 99 ? "99+" : paraHoy.length}
    </span>
  );
}
