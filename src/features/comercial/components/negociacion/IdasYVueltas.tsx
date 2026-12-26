import { ArrowLeft, ArrowRight, Ban, Check, Clock3, PencilLine, RotateCcw, StickyNote } from "lucide-react";

import type { MovimientoNegociacion } from "../../comercial.types";
import { dinero } from "../../negociacion.model";
import { formatDateTime } from "../../utils/comercial.formatters";

const TIPOS: Record<MovimientoNegociacion["tipo"], { titulo: string; icono: typeof Check; color: string }> = {
  envio: { titulo: "Oferta enviada", icono: ArrowRight, color: "border-sky-500/40 bg-sky-500/10" },
  cambio: { titulo: "El cliente pide un cambio", icono: ArrowLeft, color: "border-amber-500/50 bg-amber-500/15" },
  correccion: { titulo: "Corrección nuestra", icono: PencilLine, color: "border-dashed border-border bg-card" },
  aceptacion: { titulo: "El cliente aceptó", icono: Check, color: "border-emerald-500/50 bg-emerald-500/15" },
  rechazo: { titulo: "El cliente rechazó la oferta", icono: Ban, color: "border-destructive/40 bg-destructive/10" },
  cierre: { titulo: "Oferta cerrada", icono: Ban, color: "border-border bg-secondary/60" },
  reapertura: { titulo: "Oferta reabierta", icono: RotateCcw, color: "border-sky-500/40 bg-sky-500/10" },
  nota: { titulo: "Contacto", icono: StickyNote, color: "border-dashed border-border bg-card" },
};

/** La negociación como una conversación: la ejecutiva a la izquierda, el cliente a la derecha. */
export default function IdasYVueltas({ movimientos }: { movimientos: MovimientoNegociacion[] }) {
  if (movimientos.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">Todavía no se envió nada al cliente.</p>;
  return (
    <div>
      <div className="mb-3 flex justify-between text-xs font-semibold text-muted-foreground"><span>Nosotros</span><span>Cliente</span></div>
      <ol className="space-y-3">
        {movimientos.map((item) => {
          const { titulo, icono, color } = TIPOS[item.tipo];
          const automatico = item.tipo === "cierre" && item.lado === "sistema";
          const Icono = automatico ? Clock3 : icono;
          return (
            <li key={item.id} className={`flex ${item.lado === "cliente" ? "justify-end" : item.lado === "sistema" ? "justify-center" : ""}`}>
              <div className={`min-w-0 max-w-[88%] rounded-xl border px-3.5 py-2.5 sm:max-w-[70%] ${color}`}>
                <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-foreground">
                  <Icono className="h-4 w-4 shrink-0" />
                  {automatico ? "Cerrada por falta de respuesta" : item.titulo || titulo}
                  {item.tipo === "envio" && item.version && <span>V{item.version}</span>}
                  {item.total !== null && <span className="font-normal">{dinero(item.moneda, item.total)}</span>}
                </p>
                {item.motivo && <p className="mt-1 text-sm text-foreground">Motivo: <strong className="font-semibold">{item.motivo}</strong></p>}
                {item.cambios.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-sm text-foreground">
                    {item.cambios.map(({ campo, antes, ahora }) => (
                      <li key={campo}>{campo}: {antes && <><span className="text-muted-foreground line-through">{antes}</span> → </>}<strong className="font-semibold">{ahora}</strong></li>
                    ))}
                  </ul>
                )}
                {item.texto && !automatico && <p className="mt-1 whitespace-pre-line break-words text-sm text-foreground">{item.texto}</p>}
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {formatDateTime(item.fecha)}{item.medio && ` · ${item.medio}`} · {item.lado === "cliente" ? `Registró ${item.usuario}` : item.usuario}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
