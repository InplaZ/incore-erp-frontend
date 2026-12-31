/** Cifras de los reclamos: por qué reclaman, qué lo causó, quiénes, y cuánto se tarda en resolver. */

import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { formatNumber } from "@/features/comercial/utils/comercial.formatters";

import { CONTROL, ETIQUETA, SECUNDARIO } from "../components/estilos";
import { useIndicadoresReclamos } from "../reclamos.hooks";
import { periodos } from "../reclamos.model";
import type { CifraReclamos } from "../reclamos.types";

const cantidad = (total: number, uno: string, varios: string) => `${total} ${total === 1 ? uno : varios}`;

export default function IndicadoresReclamosPage() {
  // El período queda en la dirección: se puede compartir y no se pierde al volver.
  const [params, setParams] = useSearchParams();
  const opciones = periodos();
  const inicial = opciones[2];
  const desde = params.get("desde") ?? inicial.desde;
  const hasta = params.get("hasta") ?? inicial.hasta;
  const elegir = (nuevo: { desde: string; hasta: string }) => setParams({ desde: nuevo.desde, hasta: nuevo.hasta }, { replace: true });
  const invertido = Boolean(desde && hasta && desde > hasta);
  const { data, isLoading, isError, isPlaceholderData, refetch } = useIndicadoresReclamos({ ...(desde && { desde }), ...(hasta && { hasta }) });

  return (
    <div className="space-y-4">
      <Link to="/reclamos" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Volver a reclamos</Link>
      <div>
        <h1 className="text-2xl font-bold text-foreground">Indicadores de reclamos</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">De los reclamos que los clientes hicieron en el período elegido.</p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
        <div role="group" aria-label="Período" className="flex flex-wrap gap-1.5">
          {opciones.map((opcion) => {
            const activa = opcion.desde === desde && opcion.hasta === hasta;
            return <button key={opcion.nombre} type="button" aria-pressed={activa} onClick={() => elegir(opcion)} className={`h-10 rounded-lg border px-3 text-sm font-medium ${activa ? "border-primary bg-primary/10 text-foreground" : "border-border text-foreground hover:bg-secondary"}`}>{opcion.nombre}</button>;
          })}
        </div>
        <div><label htmlFor="indicadores-desde" className={ETIQUETA}>Desde</label><input id="indicadores-desde" type="date" value={desde} max={hasta || undefined} onChange={(event) => elegir({ desde: event.target.value, hasta })} className={CONTROL} /></div>
        <div><label htmlFor="indicadores-hasta" className={ETIQUETA}>Hasta</label><input id="indicadores-hasta" type="date" value={hasta} min={desde || undefined} onChange={(event) => elegir({ desde, hasta: event.target.value })} className={CONTROL} /></div>
        {invertido && <p role="alert" className="text-sm font-medium text-destructive">La fecha inicial es posterior a la final.</p>}
      </div>

      {isLoading ? <p className="py-16 text-center text-sm text-muted-foreground">Cargando indicadores…</p> : isError || !data ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center text-sm">
          <p role="alert" className="text-destructive">No se pudieron cargar los indicadores.</p>
          <button type="button" onClick={() => void refetch()} className={SECUNDARIO}>Reintentar</button>
        </div>
      ) : data.total === 0 ? (
        <p className="rounded-xl border border-border bg-card py-16 text-center text-sm text-muted-foreground">No hubo reclamos en este período{data.anulados > 0 && ` (${cantidad(data.anulados, "anulado", "anulados")})`}.</p>
      ) : (
        <div className={`space-y-4 ${isPlaceholderData ? "opacity-60" : ""}`}>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Cifra nombre="Reclamos" valor={data.total}>{data.anulados > 0 ? `Sin contar ${cantidad(data.anulados, "anulado", "anulados")}` : "Recibidos en el período"}</Cifra>
            <Cifra nombre="Abiertos" valor={data.abiertos}>{cantidad(data.cerrados, "cerrado", "cerrados")} · {cantidad(data.no_procede, "no procede", "no proceden")}</Cifra>
            <Cifra nombre="Tiempo de resolución" valor={data.dias_promedio === null ? "—" : `${formatNumber(data.dias_promedio)} ${data.dias_promedio === 1 ? "día" : "días"}`}>
              {data.dias_mediana === null ? "Todavía no terminó ninguno" : `Promedio. La mitad se resolvió en ${formatNumber(data.dias_mediana)} días o menos`}
            </Cifra>
            <Cifra nombre="Reaperturas" valor={data.reaperturas.reabiertos + data.reaperturas.no_conformes}>
              {data.reaperturas.reclamos === 0 ? "Ninguna" : `${data.reaperturas.reabiertos} tras el cierre · ${data.reaperturas.no_conformes} por cliente no conforme`}
            </Cifra>
          </dl>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Barras titulo="Por qué reclaman" cifras={data.motivos} total={data.total} nota={data.dirigidos.length > 0 && `Contra ${data.dirigidos.map((item) => `${item.clave === "persona" ? "una persona" : "un producto"}: ${item.total}`).join(" · ")}`} />
            <Barras titulo="Motivos más repetidos" cifras={data.opciones} total={data.total - data.sin_opcion} vacio="Ningún reclamo tiene un motivo detallado." nota={data.sin_opcion > 0 && `${cantidad(data.sin_opcion, "reclamo no tiene", "reclamos no tienen")} el motivo detallado.`} />
            <Barras titulo="Qué lo causó" cifras={data.causas} total={data.total - data.sin_causa} vacio="Todavía no se concluyó ninguna investigación." nota={data.sin_causa > 0 && `${cantidad(data.sin_causa, "reclamo todavía no tiene", "reclamos todavía no tienen")} una investigación concluida.`} />
            <Barras titulo="Productos con más reclamos" cifras={data.productos} total={data.total - data.sin_producto} vacio="Ningún reclamo indica el producto." nota={data.sin_producto > 0 && `${cantidad(data.sin_producto, "reclamo no indica", "reclamos no indican")} el producto.`} />
            <Barras titulo="Clientes con más reclamos" cifras={data.clientes} total={data.total} enlace={(cliente) => `/clientes/${cliente}`} />
            <Barras titulo="Cómo quedó el cliente" cifras={data.conformidad} total={data.cerrados} vacio="Todavía no se cerró ninguno." nota={data.cerrados > 0 && "Solo de los reclamos cerrados."} />
          </div>
        </div>
      )}
    </div>
  );
}

function Cifra({ nombre, valor, children }: { nombre: string; valor: string | number; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <dt className="text-sm text-muted-foreground">{nombre}</dt>
      <dd className="mt-1 text-2xl font-semibold text-foreground">{valor}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{children}</dd>
    </div>
  );
}

/** De mayor a menor, con su cifra escrita: la barra solo ayuda a comparar. */
function Barras({ titulo, cifras, total, vacio, nota, enlace }: {
  titulo: string;
  cifras: CifraReclamos[];
  /** Sobre cuántos se calcula el porcentaje. */
  total: number;
  vacio?: string;
  nota?: string | false;
  enlace?: (clave: CifraReclamos["clave"]) => string;
}) {
  const mayor = Math.max(1, ...cifras.map((item) => item.total));
  return (
    <section className="rounded-xl border border-border bg-card">
      <h2 className="border-b border-border px-5 py-4 text-base font-semibold text-foreground">{titulo}</h2>
      <div className="p-5">
        {cifras.length === 0 ? <p className="text-sm text-muted-foreground">{vacio}</p> : (
          <ul className="space-y-3">
            {cifras.map((item) => (
              <li key={item.clave} className="text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  {enlace ? <Link to={enlace(item.clave)} className="min-w-0 break-words font-medium text-primary hover:underline">{item.nombre}</Link> : <span className="min-w-0 break-words text-foreground">{item.nombre}</span>}
                  <span className="shrink-0 whitespace-nowrap text-foreground"><strong className="font-semibold">{item.total}</strong> <span className="text-xs text-muted-foreground">({Math.round((item.total / total) * 100)} %)</span></span>
                </div>
                <div aria-hidden className="mt-1 h-2 rounded-r bg-secondary"><div className="h-2 rounded-r bg-primary" style={{ width: `${(item.total / mayor) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
        {nota && <p className="mt-4 text-xs text-muted-foreground">{nota}</p>}
      </div>
    </section>
  );
}
