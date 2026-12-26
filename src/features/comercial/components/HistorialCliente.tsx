import { useState } from "react";
import { Link } from "react-router-dom";

import { useLineaTiempoCliente } from "../comercial.hooks";
import type { EventoLineaTiempo } from "../comercial.types";
import { CATEGORIAS, formatDate, horaEvento } from "../utils/comercial.formatters";
import TablaCliente from "./TablaCliente";

type Categoria = EventoLineaTiempo["categoria"];

const diaCorto = (fecha: string) => {
  const dia = new Date(fecha);
  const ayer = new Date();
  if (dia.toDateString() === ayer.toDateString()) return "Hoy";
  ayer.setDate(ayer.getDate() - 1);
  return dia.toDateString() === ayer.toDateString() ? "Ayer" : formatDate(fecha);
};

/** Todo lo que pasó con el cliente, de lo más reciente a lo más antiguo. */
export default function HistorialCliente({ clienteId }: { clienteId: number }) {
  const { data = [], isLoading, isError } = useLineaTiempoCliente(clienteId);
  const [categoria, setCategoria] = useState<Categoria | "">("");
  const total = (valor: Categoria) => data.filter((evento) => evento.categoria === valor).length;

  return (
    <section className="min-w-0 rounded-xl border border-border bg-card">
      <header className="border-b border-border px-5 py-4">
        <h2 className="text-base font-semibold text-foreground">Historial</h2>
        <p className="mt-1 text-sm text-muted-foreground">Lo que ya pasó con este cliente, desde lo más reciente.</p>
      </header>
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
                  <time dateTime={evento.fecha}><span className="block">{diaCorto(evento.fecha)}</span><span className="text-xs text-muted-foreground">{horaEvento(evento.fecha)}</span></time>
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
                  {evento.pedido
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
