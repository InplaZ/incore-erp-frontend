import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { useAuthStore } from "@/app/store/auth.store";

import { deQuienEs, PASOS } from "../reclamos.model";
import type { EtapaReclamo, Reclamo } from "../reclamos.types";

/** Una etapa del reclamo: abierta y destacada si es la que sigue; si no, resumida en una línea. */
export default function Etapa({ reclamo, etapa, titulo, resumen, aviso, abierta, children }: {
  reclamo: Reclamo;
  etapa: EtapaReclamo;
  titulo: string;
  resumen?: ReactNode;
  /** Reemplaza a quién le toca, si para este usuario hay algo más preciso. */
  aviso?: string;
  /** Si no es la que sigue, empieza desplegada. */
  abierta?: boolean;
  children: ReactNode;
}) {
  const usuario = useAuthStore((state) => state.user?.id ?? null);
  const paso = reclamo.turno && PASOS[reclamo.turno.paso];
  if (paso?.etapa === etapa) {
    const { texto, mio } = deQuienEs(reclamo, usuario);
    const destacada = mio || Boolean(aviso);
    return (
      <section aria-label="Qué sigue" className={`rounded-xl border bg-card ${destacada ? "border-primary/40" : "border-border"}`}>
        <header className={`rounded-t-xl border-b px-5 py-4 ${destacada ? "border-primary/20 bg-primary/5" : "border-border bg-secondary/60"}`}>
          <p className={`text-sm font-medium ${destacada ? "text-primary" : "text-foreground"}`}>Qué sigue · {aviso ?? texto}</p>
          <h2 className="mt-0.5 text-lg font-semibold text-foreground">{paso.texto}</h2>
        </header>
        <div className="space-y-4 p-5">{children}</div>
      </section>
    );
  }
  return (
    <details open={abierta} className="group rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 break-words"><strong className="text-base font-semibold text-foreground">{titulo}</strong>{resumen && <span className="text-foreground"> · {resumen}</span>}</span>
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-border p-5">{children}</div>
    </details>
  );
}
