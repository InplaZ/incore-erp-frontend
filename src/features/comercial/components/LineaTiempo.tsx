import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { horaDe, nombreDelDia } from "../agenda.model";
import type { EventoLineaTiempo } from "../comercial.types";
import { useEstadoRegreso } from "../regreso";
import { CATEGORIAS } from "../utils/comercial.formatters";

const POR_PAGINA = 40;

/** Lo que pasó, de lo más reciente a lo más antiguo, con quién lo hizo. */
export default function LineaTiempo({ eventos, cargando, error }: {
  eventos: EventoLineaTiempo[];
  cargando: boolean;
  error: boolean;
}) {
  const regreso = useEstadoRegreso();
  const [limite, setLimite] = useState(POR_PAGINA);
  const dias = useMemo(() => {
    const grupos = new Map<string, EventoLineaTiempo[]>();
    eventos.slice(0, limite).forEach((evento) => {
      const dia = new Date(evento.fecha).toDateString();
      grupos.set(dia, [...(grupos.get(dia) ?? []), evento]);
    });
    return [...grupos.values()];
  }, [eventos, limite]);

  if (cargando) return <Mensaje>Cargando historial…</Mensaje>;
  if (error) return <p role="alert" className="px-5 py-8 text-center text-sm text-destructive">No se pudo cargar el historial.</p>;

  return (
    <>
      {eventos.length === 0 && <Mensaje>Todavía no hay nada registrado.</Mensaje>}
      <div className="space-y-5 px-5 py-4">
        {dias.map((items) => (
          <section key={items[0].id}>
            <h3 className="mb-3 text-xs font-semibold text-muted-foreground">{nombreDelDia(new Date(items[0].fecha), new Date())}</h3>
            <ol>
              {items.map((evento, index) => {
                const { icono: Icono, color } = CATEGORIAS[evento.categoria];
                return (
                  <li key={evento.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < items.length - 1 && <span aria-hidden className="absolute bottom-0 left-4 top-8 w-px bg-border" />}
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${color}`}><Icono className="h-4 w-4" /></span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-medium text-foreground">{evento.titulo}</p>
                      {evento.detalle && <p className="mt-0.5 whitespace-pre-line break-words text-sm text-muted-foreground">{evento.detalle}</p>}
                      <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                        <time dateTime={evento.fecha}>{horaDe(new Date(evento.fecha))}</time>
                        <span aria-hidden>·</span><span>{evento.usuario}</span>
                        {evento.solicitud && <><span aria-hidden>·</span><Link to={`/requerimientos/${evento.solicitud}`} state={regreso} className="font-medium text-primary hover:underline">Oferta #{evento.solicitud}</Link></>}
                        {evento.pedido && <><span aria-hidden>·</span><Link to={`/pedido?pedido=${evento.pedido}`} className="font-medium text-primary hover:underline">Ver pedido</Link></>}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
      {eventos.length > limite && (
        <div className="border-t border-border p-4 text-center">
          <button type="button" onClick={() => setLimite((actual) => actual + POR_PAGINA)} className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary">
            Mostrar más ({eventos.length - limite} restantes)
          </button>
        </div>
      )}
    </>
  );
}

const Mensaje = ({ children }: { children: string }) => <p className="px-5 py-8 text-center text-sm text-muted-foreground">{children}</p>;
