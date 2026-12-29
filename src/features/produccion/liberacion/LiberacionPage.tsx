/**
 * Homologación — Almacenes pone el número a los productos nuevos de las OT que la ejecutiva ya aprobó.
 * La lista va por producto y no por orden: un número sirve para todas sus órdenes.
 */
import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { CATEGORIA } from "@/app/config/categorias";
import { LoadingState } from "@/components/ui/States";
import { useListaDetalle } from "@/hooks/usePosicion";
import { fechaCorta, mensajeError } from "../programacion/programacion.model";
import { DetalleProducto } from "./DetalleProducto";
import { useLiberacion } from "./liberacion.api";
import { ESTADOS, FILTROS, agrupar, enFiltro, entregaDe, filtrarProductos, lista as enumerar, rolLiberacion, sinRepetir, type Filtro, type ProductoPorHomologar } from "./liberacion.model";
import "../pedidos-ids/pedidos-ids.css";
import "../programacion/programacion.css";
import "../listas.css";
import "./liberacion.css";

const idDe = (p: ProductoPorHomologar) => p.ordenes[0].orden_produccion.id;
const tieneOrden = (p: ProductoPorHomologar, id: number | null) => p.ordenes.some(o => o.orden_produccion.id === id);

export default function LiberacionPage() {
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState<Filtro>("pendientes");
  const [busqueda, setBusqueda] = useState("");
  const q = useLiberacion();
  const productos = useMemo(() => agrupar(q.data?.ordenes ?? []), [q.data]);
  const visibles = useMemo(() => filtrarProductos(productos, filtro, busqueda), [productos, filtro, busqueda]);

  // `id` es una orden: así llegan los avisos. En la computadora, sin elegir, se abre el primero que falta
  // y se queda ahí aunque la lista cambie de orden al refrescarse.
  const elegido = Number(params.get("id")) || null;
  const [primero, setPrimero] = useState<string | null>(null);
  if (!productos.some(p => p.clave === primero) && productos.length > 0) {
    setPrimero((productos.find(p => p.estado !== "homologado") ?? productos[0]).clave);
  }
  const abierto = productos.find(p => (elegido ? tieneOrden(p, elegido) : p.clave === primero));
  const elegir = (p: ProductoPorHomologar) => setParams({ id: String(idDe(p)) });

  const { lista, detalle } = useListaDetalle(elegido, !q.isLoading);

  if (q.isLoading) return <LoadingState message="Cargando productos por homologar…" />;

  return (
    <main className={`${CATEGORIA.produccion} pid prg lib pagina-larga mx-auto w-full max-w-[1600px]${elegido ? " lib-elegida" : ""}`}>
      <header className="pid-top">
        <div>
          <div className="pid-eyebrow">INCORE / Trazabilidad y control</div>
          <h1 className="pid-title">Homologación</h1>
          <p className="pid-subtitle">Almacenes homologa los productos nuevos de las órdenes aprobadas, antes de producirlos</p>
        </div>
        <div className="pid-top-actions">
          <span className="pid-chip">{rolLiberacion(q.data)}</span>
          <button type="button" className="pid-btn" disabled={q.isFetching} onClick={() => void q.refetch()}>
            <RefreshCw className={q.isFetching ? "pid-spin" : undefined} /> Actualizar
          </button>
        </div>
      </header>

      {q.error && <div className="pid-banner error" role="alert">{mensajeError(q.error)}</div>}

      <div className="lib-cols">
        <section className="lista-fija lib-lista" aria-label="Productos">
          <div className="lib-filtros" role="group" aria-label="Mostrar">
            {FILTROS.map(f => (
              <button key={f.filtro} type="button" className={`pid-btn${filtro === f.filtro ? " blue" : ""}`} aria-pressed={filtro === f.filtro} onClick={() => setFiltro(f.filtro)}>
                {f.label} ({productos.filter(p => enFiltro(p, f.filtro)).length})
              </button>
            ))}
          </div>
          <input
            className="pid-input"
            type="search"
            placeholder="Buscar producto, orden, cliente o N.º"
            aria-label="Buscar producto, orden, cliente o N.º"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
          />
          <div ref={lista} className="lista-filas lib-filas">
            {visibles.length === 0 && (
              <p className="pid-empty">
                {productos.length === 0 ? "No hay órdenes de trabajo aprobadas."
                  : filtro === "pendientes" && !busqueda.trim() ? "No falta homologar ningún producto." : "No hay productos aquí."}
              </p>
            )}
            {visibles.map(p => {
              const entrega = entregaDe(p.ordenes[0]);
              return (
                <button key={p.clave} type="button" className={`lib-fila${p === abierto ? " sel" : ""}`} aria-pressed={p === abierto} data-elegida={p === abierto} onClick={() => elegir(p)}>
                  <b>{p.nombre}</b>
                  <span>{enumerar(p.ordenes.map(o => o.orden_produccion.numero))} · {enumerar(sinRepetir(p.ordenes.map(o => o.pedido?.cliente)))}</span>
                  <span className="lib-fila-pie">
                    <span className={`pid-badge ${ESTADOS[p.estado].tono}`}>{p.homologacion?.numero ? `N.º ${p.homologacion.numero}` : ESTADOS[p.estado].label}</span>
                    <span>{entrega ? <>entrega <b>{fechaCorta(entrega)}</b></> : "sin fecha de entrega"}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section ref={detalle} className="lib-detalle" aria-label="Producto elegido">
          <button type="button" className="pid-link lib-volver" onClick={() => setParams({})}>‹ Todos los productos</button>
          {abierto && q.data ? (
            <DetalleProducto
              key={abierto.clave}
              producto={abierto}
              siguiente={productos.find(p => p.estado === "pendiente" && p.homologacion && p !== abierto)}
              puedeHomologar={q.data.puede_homologar}
              ultimo={q.data.ultimo_numero}
              onSeguir={elegir}
              onHecho={() => { if (!tieneOrden(abierto, elegido)) elegir(abierto); }}
            />
          ) : <p className="pid-empty">{elegido ? "La orden todavía no está aprobada o ya terminó." : "Aquí se ve el producto que se va a homologar."}</p>}
        </section>
      </div>
    </main>
  );
}
