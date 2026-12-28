import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useLineaTiempoReclamos } from "@/features/reclamos/reclamos.hooks";

import { diaCorto, horaDe } from "../agenda.model";
import { useLineaTiempoCliente } from "../comercial.hooks";
import type { EventoLineaTiempo } from "../comercial.types";
import { CATEGORIAS, formatDate } from "../utils/comercial.formatters";
import TablaCliente from "./TablaCliente";

type Categoria = EventoLineaTiempo["categoria"];

/** Todo lo que pasó con el cliente, de lo más reciente a lo más antiguo. */
export default function HistorialCliente({ clienteId }: { clienteId: number }) {
  const comercial = useLineaTiempoCliente(clienteId);
  const reclamos = useLineaTiempoReclamos(clienteId);
  const { isError } = comercial;
  const isLoading = comercial.isLoading || reclamos.isLoading;
  const data = useMemo(
    () => [...(comercial.data ?? []), ...(reclamos.data ?? [])].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()),
    [comercial.data, reclamos.data],
  );
  const [categoria, setCategoria] = useState<Categoria | "">("");
  const total = (valor: Categoria) => data.filter((evento) => evento.categoria === valor).length;

  return (
    <section className="min-w-0 rounded-xl border border-border bg-card">
      <header className="border-b border-border px-5 py-4">
        <h2 className="text-base font-semibold text-foreground">Historial</h2>
        <p className="mt-1 text-sm text-muted-foreground">Lo que ya pasó con este cliente, desde lo más reciente.</p>
      </header>
      {reclamos.isError && !isError && <p role="alert" className="px-5 pt-4 text-sm text-destructive">No se pudieron cargar los reclamos; lo demás está completo.</p>}
      {isError ? <p role="alert" className="px-5 py-8 text-sm text-destructive">No se pudo cargar el historial.</p> : (
        <TablaCliente
          columnas={["Cuándo", "Qué pasó", "Quién", "Ver"]}
          items={categoria ? data.filter((evento) => evento.categoria === categoria) : data}
          grupo={categoria}
          porPagina={8}
          cargando={isLoading}
          placeholder="Buscar en el historial"
          textoBusqueda={(evento) => [evento.titulo, evento.detalle, evento.usuario, formatDate(evento.fecha), evento.solicitud && `Oferta #${evento.solicitud}`].filter(Boolean).join(" ")}
          vacio={<p className="px-5 py-8 text-center text-sm text-muted-foreground">Todavía no hay nada registrado.</p>}
          filtros={(
            <select value={categoria} onChange={(event) => setCategoria(event.target.value as Categoria | "")} aria-label="Filtrar historial" className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
              <option value="">Todo ({data.length})</option>
              {(Object.keys(CATEGORIAS) as Categoria[]).filter((valor) => total(valor) > 0).map((valor) => (
                <option key={valor} value={valor}>{CATEGORIAS[valor].nombre} ({total(valor)})</option>
              ))}
            </select>
          )}
          fila={(evento) => {
            const { icono: Icono, color } = CATEGORIAS[evento.categoria];
            return (
              <>
                <td className="whitespace-nowrap px-4 py-3 align-top">
                  <time dateTime={evento.fecha}><span className="block">{diaCorto(new Date(evento.fecha), new Date())}</span><span className="text-xs text-muted-foreground">{horaDe(new Date(evento.fecha))}</span></time>
                </td>
                <td className="w-full px-4 py-3 align-top">
                  <div className="flex gap-3">
                    <span title={CATEGORIAS[evento.categoria].nombre} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${color}`}><Icono className="h-3.5 w-3.5" /></span>
                    <div className="min-w-0">
                      <p className="font-medium">{evento.titulo}</p>
                      {evento.detalle && <p className="mt-0.5 whitespace-pre-line break-words text-xs text-muted-foreground">{evento.detalle}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 align-top text-muted-foreground">{evento.usuario}</td>
                <td className="whitespace-nowrap px-4 py-3 align-top">
                  {evento.reclamo
                    ? <Link to={`/reclamos/${evento.reclamo}`} className="font-medium text-primary hover:underline">Reclamo</Link>
                    : evento.pedido
                    ? <Link to={`/pedido?pedido=${evento.pedido}`} className="font-medium text-primary hover:underline">Pedido</Link>
                    : evento.solicitud
                      ? <Link to={`/requerimientos/${evento.solicitud}`} className="font-medium text-primary hover:underline">Oferta #{evento.solicitud}</Link>
                      : <span className="text-muted-foreground">—</span>}
                </td>
              </>
            );
          }}
        />
      )}
    </section>
  );
}
