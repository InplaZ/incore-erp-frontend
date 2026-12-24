import { useMemo, useState } from "react";
import { CalendarClock, FileText, ShoppingCart, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

import { nombreDelDia } from "../agenda.model";
import type { EventoLineaTiempo } from "../comercial.types";

type Categoria = EventoLineaTiempo["categoria"];

const POR_PAGINA = 40;
const CATEGORIAS: Record<Categoria, { nombre: string; icono: typeof FileText; color: string }> = {
  actividad: { nombre: "Actividades", icono: CalendarClock, color: "bg-primary/15 text-primary" },
  oferta: { nombre: "Ofertas", icono: FileText, color: "bg-sky-500/15 text-sky-600" },
  pedido: { nombre: "Pedidos", icono: ShoppingCart, color: "bg-emerald-500/15 text-emerald-600" },
  ficha: { nombre: "Datos del cliente", icono: UserRound, color: "bg-amber-500/15 text-amber-600" },
};
const hora = (fecha: Date) => fecha.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });

/** Lo que pasó, de lo más reciente a lo más antiguo, con quién lo hizo. */
export default function LineaTiempo({ eventos, cargando, error, conFiltros }: {
  eventos: EventoLineaTiempo[];
  cargando: boolean;
  error: boolean;
  /** Botones para ver solo actividades, ofertas, pedidos o datos. */
  conFiltros?: boolean;
}) {
  const [categoria, setCategoria] = useState<Categoria | null>(null);
  const [limite, setLimite] = useState(POR_PAGINA);
  const filtrados = useMemo(() => (categoria ? eventos.filter((item) => item.categoria === categoria) : eventos), [eventos, categoria]);
  const dias = useMemo(() => {
    const grupos = new Map<string, EventoLineaTiempo[]>();
    filtrados.slice(0, limite).forEach((evento) => {
      const dia = new Date(evento.fecha).toDateString();
      grupos.set(dia, [...(grupos.get(dia) ?? []), evento]);
    });
    return [...grupos.values()];
  }, [filtrados, limite]);

  if (cargando) return <Mensaje>Cargando historial…</Mensaje>;
  if (error) return <p role="alert" className="px-5 py-8 text-center text-sm text-destructive">No se pudo cargar el historial.</p>;

  const total = (valor: Categoria) => eventos.filter((item) => item.categoria === valor).length;
  const boton = (activo: boolean) => `rounded-full border px-3 py-1 text-xs font-medium ${activo
    ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary"}`;

  return (
    <>
      {conFiltros && eventos.length > 0 && (
        <div role="group" aria-label="Filtrar historial" className="flex flex-wrap gap-1.5 border-b border-border px-5 py-3">
          <button type="button" aria-pressed={!categoria} onClick={() => setCategoria(null)} className={boton(!categoria)}>Todo ({eventos.length})</button>
          {(Object.keys(CATEGORIAS) as Categoria[]).filter((valor) => total(valor) > 0).map((valor) => (
            <button key={valor} type="button" aria-pressed={categoria === valor} onClick={() => { setCategoria(valor); setLimite(POR_PAGINA); }} className={boton(categoria === valor)}>
              {CATEGORIAS[valor].nombre} ({total(valor)})
            </button>
          ))}
        </div>
      )}
      {filtrados.length === 0 && <Mensaje>Todavía no hay nada registrado.</Mensaje>}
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
                        <time dateTime={evento.fecha}>{hora(new Date(evento.fecha))}</time>
                        <span aria-hidden>·</span><span>{evento.usuario}</span>
                        {evento.solicitud && <><span aria-hidden>·</span><Link to={`/requerimientos/${evento.solicitud}`} className="font-medium text-primary hover:underline">Oferta #{evento.solicitud}</Link></>}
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
      {filtrados.length > limite && (
        <div className="border-t border-border p-4 text-center">
          <button type="button" onClick={() => setLimite((actual) => actual + POR_PAGINA)} className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary">
            Mostrar más ({filtrados.length - limite} restantes)
          </button>
        </div>
      )}
    </>
  );
}

const Mensaje = ({ children }: { children: string }) => <p className="px-5 py-8 text-center text-sm text-muted-foreground">{children}</p>;
