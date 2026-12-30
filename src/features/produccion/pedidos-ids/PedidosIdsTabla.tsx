/** Lista de seguimiento: una fila por pedido con su recorrido por áreas, y al abrirla, cada producto. */
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import { BotonHojaOT } from "../components/BotonHojaOT";
import { editable } from "../registro/registro.model";
import type { PedidoIdProduccion, PedidoIdsFase, PedidoIdsPedido, PedidoIdsProducto } from "../pedidos-ids.types";
import {
  cantidadLegible, especificacionesLegibles, estadoId, fechaLegible, filaMasRetrasada, filasIds, fmt, fmtBs, fmtPct, importeId, medidaProducto, ESTADO_LABEL, estadoPedido, productosConPendiente, riesgoPedido,
  textoPlazo, toNumber, type FilaId, type Riesgo,
} from "./pedidos-ids.model";

export interface PedidosIdsTablaProps {
  pedidos: PedidoIdsPedido[];
  abiertos: Set<number>;
  canCrearRuta: boolean;
  creandoRuta: boolean;
  onAbrir: (pedidoId: number) => void;
  onAgregarId: (pedido: PedidoIdsPedido) => void;
  onPdf: (pedido: PedidoIdsPedido, idId?: number) => void;
  onCrearRuta: (id: PedidoIdProduccion) => void;
  onCorte: (producto: PedidoIdsProducto) => void;
}

const COLUMNAS = "xl:grid-cols-[minmax(0,1.2fr)_9.75rem_minmax(0,1.9fr)_5.5rem_5rem_5.75rem_1rem]";
const BOTON = "inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";

const TONO: Record<Riesgo, string> = {
  late: "text-red-700 dark:text-red-300",
  red: "text-red-700 dark:text-red-300",
  yellow: "text-amber-700 dark:text-amber-300",
  green: "text-emerald-700 dark:text-emerald-300",
  none: "text-muted-foreground",
  closed: "text-muted-foreground",
};

const LUCES: Array<{ riesgos: Riesgo[]; encendida: string }> = [
  { riesgos: ["late", "red"], encendida: "bg-red-500" },
  { riesgos: ["yellow"], encendida: "bg-amber-400" },
  { riesgos: ["green"], encendida: "bg-emerald-500" },
];

/** Semáforo de entrega: la luz se reconoce por color y por posición; el texto de al lado lo dice en palabras. */
export function Semaforo({ riesgo }: { riesgo: Riesgo }) {
  if (riesgo === "closed") return <Check className="h-6 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />;
  return (
    <span aria-hidden="true" className="flex shrink-0 flex-col gap-0.5 rounded-full bg-slate-800 p-1 dark:bg-black">
      {LUCES.map(luz => <span key={luz.encendida} className={`h-3 w-3 rounded-full ${luz.riesgos.includes(riesgo) ? luz.encendida : "bg-slate-600"}`} />)}
    </span>
  );
}

const TONO_ESTADO = {
  finalizado: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  en_curso: "bg-blue-100 text-blue-900 dark:bg-blue-400/15 dark:text-blue-300",
  pendiente: "bg-muted text-muted-foreground",
  neutral: "bg-muted text-muted-foreground",
};

export function PedidosIdsTabla(props: PedidosIdsTablaProps) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className={`hidden gap-x-4 border-b border-border bg-muted/50 px-4 py-2 text-sm text-muted-foreground xl:grid ${COLUMNAS}`} aria-hidden="true">
        <span>Pedido</span><span>Entrega</span><span>Avance por área</span>
        <span className="text-right">Kilos</span><span className="text-right">Unidades</span><span className="text-right">Importe Bs</span>
      </div>
      <ul className="divide-y divide-border">
        {props.pedidos.map(pedido => <FilaPedido key={pedido.id} {...props} pedido={pedido} abierto={props.abiertos.has(pedido.id)} />)}
      </ul>
    </div>
  );
}

function FilaPedido({ pedido, abierto, ...props }: PedidosIdsTablaProps & { pedido: PedidoIdsPedido; abierto: boolean }) {
  const riesgo = riesgoPedido(pedido);
  const Flecha = abierto ? ChevronDown : ChevronRight;
  const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const kilos = pedido.kg_objetivo_completo === false && !toNumber(pedido.kg_objetivo) ? null : pedido.kg_objetivo;
  return (
    <li>
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => props.onAbrir(pedido.id)}
        className={`grid w-full items-center gap-x-4 gap-y-2 px-4 py-2.5 text-left transition hover:bg-muted/60 ${COLUMNAS} ${abierto ? "bg-primary/5" : ""}`}
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{pedido.cliente || "Sin cliente"}</span>
          <span className="block truncate text-sm text-muted-foreground">{pedido.numero}</span>
          <span className="block truncate text-xs text-muted-foreground">{contar(pedido.productos.length, "producto", "productos")} · {contar(pedido.cantidad_ids, "orden", "órdenes")}</span>
        </span>
        <span className="flex items-center gap-2.5">
          <Semaforo riesgo={riesgo} />
          <span className="text-sm">
            <span className={`block font-semibold ${TONO[riesgo]}`}>{textoPlazo(pedido)}</span>
            {pedido.fecha_entrega && <span className="block text-muted-foreground">{riesgo === "late" ? "Era el " : ""}{fechaLegible(pedido.fecha_entrega)}</span>}
          </span>
        </span>
        <span className="min-w-0">
          <span className="mb-1 flex justify-between text-xs"><b>{ESTADO_LABEL[estadoPedido(pedido)]}</b><span className="text-muted-foreground">{fmtPct(pedido.avance)} del total</span></span>
          <Recorrido pedido={pedido} />
        </span>
        <span className="grid grid-cols-3 gap-x-4 xl:contents">
          <Cantidad titulo="Kilos" pedido={kilos} recibido={pedido.kg_terminado} falta={pedido.kg_pendiente} decimales={2} parcial={pedido.kg_objetivo_completo === false} />
          <Cantidad titulo="Unidades" pedido={pedido.unidades_objetivo} recibido={pedido.unidades_terminadas} falta={pedido.unidades_pendientes} decimales={0} />
          <span className="text-sm xl:text-right">
            <span className="block text-xs text-muted-foreground xl:hidden">Importe Bs</span>
            <span className="font-semibold tabular-nums">{fmt(pedido.importe_bs)}</span>
          </span>
        </span>
        <Flecha className="hidden h-4 w-4 text-muted-foreground xl:block" />
      </button>
      {abierto && <DetallePedido {...props} pedido={pedido} />}
    </li>
  );
}

/** Lo pedido y, debajo, lo que Almacenes ya recibió y lo que falta. */
function Cantidad({ titulo, pedido, recibido, falta, decimales, parcial = false }: {
  titulo: string; pedido: string | null; recibido: string | null; falta: string | null; decimales: number; parcial?: boolean;
}) {
  return (
    <span className="text-sm tabular-nums xl:text-right">
      <span className="block text-xs text-muted-foreground xl:hidden">{titulo}</span>
      {toNumber(pedido) === null
        ? <span className="text-muted-foreground">{decimales ? "Falta el peso" : "—"}</span>
        : <>
          <span className="block font-semibold">{fmt(pedido, decimales)}{parcial && "*"}</span>
          {recibido !== null && <span className="block text-xs text-muted-foreground">Listo {fmt(recibido, decimales)}</span>}
          {falta !== null && <span className="block text-xs text-muted-foreground">Falta {fmt(falta, decimales)}</span>}
        </>}
    </span>
  );
}

/** Dónde está el pedido. Con varias órdenes manda la más retrasada. */
function Recorrido({ pedido }: { pedido: PedidoIdsPedido }) {
  const fila = filaMasRetrasada(pedido);
  if (pedido.indicadores.finalizado) return <span className="text-sm text-muted-foreground">Almacenes ya lo recibió completo</span>;
  if (!fila?.id) return <span className="text-sm text-muted-foreground">Falta generar su orden de trabajo</span>;
  if (fila.id.fases.length === 0) return <span className="text-sm text-muted-foreground">Falta definir por qué áreas pasa</span>;
  return (
    <span className="min-w-0">
      <Areas fases={fila.id.fases} />
      {filasIds(pedido).length > 1 && <span className="mt-1 block truncate text-xs text-muted-foreground">El más retrasado: {fila.producto.nombre}</span>}
    </span>
  );
}

function Areas({ fases, unidad }: { fases: PedidoIdsFase[]; unidad?: string }) {
  return (
    <span className="flex gap-2.5">
      {fases.map(fase => {
        const lista = fase.estado === "completada";
        const enCurso = fase.estado === "en_proceso";
        return (
          <span key={fase.clave} className="min-w-0 flex-1 text-xs">
            <span className="block h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <span className={`block h-full ${lista ? "bg-blue-800 dark:bg-blue-400" : "bg-blue-500"}`} style={{ width: lista ? "100%" : fmtPct(fase.avance ?? 0) }} />
            </span>
            <span className={`mt-1 block leading-tight ${enCurso ? "font-semibold" : "text-muted-foreground"}`}>
              {fase.nombre}{lista ? " ✓" : enCurso ? (fase.avance === null ? " en curso" : ` ${fmtPct(fase.avance)}`) : ""}
            </span>
            {unidad !== undefined && (
              <span className="block text-xs text-muted-foreground">
                {fase.producido === null ? "Falta el peso" : `${cantidadLegible(fase.producido, unidad).replace(/ .*/, "")} de ${cantidadLegible(fase.objetivo, unidad)}`}
                <br />
                {lista ? "Completada" : `${enCurso ? "En proceso" : "Pendiente"}${toNumber(fase.pendiente) === null ? "" : ` · faltan ${cantidadLegible(fase.pendiente, unidad).replace(/ .*/, "")}`}`}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

function DetallePedido({ pedido, onAgregarId, onPdf, ...props }: Omit<PedidosIdsTablaProps, "pedidos" | "abiertos" | "onAbrir"> & { pedido: PedidoIdsPedido }) {
  return (
    <div className="space-y-3 border-t border-border bg-muted/40 px-4 py-3">
      {filasIds(pedido).map(fila => (
        <Producto key={`${fila.producto.id}-${fila.id?.id ?? "sin"}`} {...props} fila={fila} onPdf={id => onPdf(pedido, id)} />
      ))}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {productosConPendiente(pedido).length > 0 && <button type="button" className={BOTON} onClick={() => onAgregarId(pedido)}>+ ID</button>}
        <button type="button" className={BOTON} onClick={() => onPdf(pedido)}>PDF del pedido</button>
      </div>
    </div>
  );
}

function Producto({ fila: { producto, id }, canCrearRuta, creandoRuta, onCrearRuta, onCorte, onPdf }: {
  fila: FilaId;
  canCrearRuta: boolean;
  creandoRuta: boolean;
  onCrearRuta: (id: PedidoIdProduccion) => void;
  onCorte: (producto: PedidoIdsProducto) => void;
  onPdf: (idId: number) => void;
}) {
  const estado = id ? estadoId(id) : null;
  const { corte } = producto;
  const importe = id ? importeId(producto, id) : toNumber(producto.importe_bs);
  const origen = id ?? producto;
  // Kilos y unidades se siguen por separado; lo recibido es lo que Almacenes ya aceptó.
  const cantidades = [
    { nombre: "Kilos", pedido: origen.kg_objetivo, recibido: origen.kg_terminado, falta: origen.kg_pendiente, unidad: "kg" },
    { nombre: "Unidades", pedido: origen.unidades_objetivo, recibido: origen.unidades_terminadas, falta: origen.unidades_pendientes, unidad: "" },
  ];
  const cifra = (valor: string | null, unidad: string) => (unidad ? cantidadLegible(valor, unidad) : fmt(valor, 0));
  return (
    <section aria-label={id ? `Orden ${id.numero}` : producto.nombre} className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="font-semibold" title={especificacionesLegibles(producto).join(" · ") || undefined}>{producto.nombre}</h3>
          <p className="text-sm text-muted-foreground">
            {[id && `Orden ${id.numero}`, medidaProducto(producto)].filter(Boolean).join(" · ")}
            {corte && (corte.editable && canCrearRuta
              ? <> · <button type="button" className="font-medium text-primary" onClick={() => onCorte(producto)}>{corte.ancho ? `Corte a medida: ${editable(corte.ancho)} cm` : "Cortar a medida"}</button></>
              : corte.ancho ? <> · <span>Corte a medida: {editable(corte.ancho)} cm</span></> : null)}
          </p>
        </div>
        <span className={`rounded px-2 py-0.5 text-sm font-medium ${TONO_ESTADO[estado?.tone ?? "neutral"]}`}>{estado?.label ?? "Sin orden"}{estado?.tone === "en_curso" && id ? ` · ${fmtPct(id.avance)}` : ""}</span>
      </div>

      {id && (id.fases.length > 0
        ? <div className="mt-3"><Areas fases={id.fases} unidad={producto.unidad} /></div>
        : <p className="mt-3 text-sm text-muted-foreground">Falta definir por qué áreas pasa.</p>)}

      <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-3">
        <table className="text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr><td />{["Pedido", "Recibido en Almacenes", "Falta"].map(t => <th key={t} className="pl-6 text-right font-normal">{t}</th>)}</tr>
          </thead>
          <tbody>
            {cantidades.map(fila => (
              <tr key={fila.nombre}>
                <th className="text-left font-normal text-muted-foreground">{fila.nombre}</th>
                {[fila.pedido, fila.recibido, fila.falta].map((valor, i) => (
                  <td key={i} className="whitespace-nowrap pl-6 text-right font-medium max-sm:pl-3">
                    {toNumber(valor) !== null ? cifra(valor, fila.unidad) : i === 0 && fila.unidad ? "Sin peso" : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mr-auto flex gap-x-8 text-sm">
          {id?.kilos_a_producir && <div><dt className="text-xs text-muted-foreground">A producir</dt><dd className="font-medium">{cantidadLegible(id.kilos_a_producir, "kg")}</dd></div>}
          <div><dt className="text-xs text-muted-foreground">Importe</dt><dd className="font-medium">{importe === null ? "—" : fmtBs(importe)}</dd></div>
        </dl>
        {id && (
          <div className="flex flex-wrap gap-2">
            {id.fases.length === 0 && canCrearRuta && <button type="button" className={BOTON} disabled={creandoRuta} onClick={() => onCrearRuta(id)}>Crear ruta</button>}
            <Link className={BOTON} to={`/produccion/ejecucion?id=${id.id}`}>Ver ejecución</Link>
            <BotonHojaOT ordenId={id.id} numero={id.numero} className={BOTON} />
            <button type="button" className={BOTON} onClick={() => onPdf(id.id)}>PDF de avance</button>
          </div>
        )}
      </div>
    </section>
  );
}
