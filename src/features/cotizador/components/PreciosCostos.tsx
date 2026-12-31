import { useState, type ReactNode } from "react";
import { Pencil, Plus, Search } from "lucide-react";

import { dinero, numero } from "@/features/comercial/utils/peso";

import {
  useHistorialPrecios, useMargenesComerciales, useMaterialesCotizador, useParametrosCotizador, usePreciosPorMes, useRefrescarPrecios, useTarifasImpresion,
} from "../cotizador.hooks";
import type { CambioPrecio, MargenComercial, MaterialCotizador, PreciosPorMes, TarifaImpresion } from "../cotizador.types";
import CambiarPrecioModal, { type PrecioEditable } from "./CambiarPrecioModal";
import MargenComercialModal from "./MargenComercialModal";
import MaterialCotizadorModal from "./MaterialCotizadorModal";
import TarifaImpresionModal from "./TarifaImpresionModal";

const ORDEN_PARAMETROS = ["mano_obra", "costos_indirectos", "factor_factura"];
const sinTildes = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const nombreMes = (mes: string) => {
  const [anio, numeroMes] = mes.split("-").map(Number);
  return new Date(anio, numeroMes - 1, 1).toLocaleDateString("es-BO", { month: "short" }).replace(".", "").replace(/^./, (letra) => letra.toUpperCase());
};
const cuando = (fecha: string) => new Date(fecha).toLocaleString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
/** Dos decimales como mínimo; la mano de obra admite hasta cuatro. */
const monto = (valor: string | number) => Number(valor).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

/** Qué se abrió: un precio para cambiarlo, o la ficha de una fila (null si es nueva). */
type Ficha = { de: "material"; fila: MaterialCotizador | null } | { de: "tarifa"; fila: TarifaImpresion | null } | { de: "margen"; fila: MargenComercial | null };

function Tarjeta({ titulo, ayuda, agregar, onAgregar, children }: { titulo: string; ayuda: string; agregar?: string; onAgregar?: () => void; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div><h2 className="text-lg font-bold text-foreground">{titulo}</h2><p className="text-sm text-muted-foreground">{ayuda}</p></div>
        {agregar && <button type="button" onClick={onAgregar} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-muted"><Plus className="h-4 w-4" />{agregar}</button>}
      </div>
      {children}
    </section>
  );
}

function Fila({ nombre, valor, activo = true, onCambiar, onFicha }: { nombre: string; valor: string; activo?: boolean; onCambiar?: () => void; onFicha?: () => void }) {
  return (
    <li className="flex min-h-12 items-center justify-between gap-2 text-sm">
      <span className="min-w-0 break-words">{nombre}{!activo && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Inactivo</span>}</span>
      <span className="flex shrink-0 items-center gap-1">
        <b className="tabular-nums">{valor}</b>
        {onCambiar && <button type="button" onClick={onCambiar} aria-label={`Cambiar ${nombre}`} className="min-h-10 rounded px-2 font-semibold text-primary hover:bg-muted">Cambiar</button>}
        {onFicha && <button type="button" onClick={onFicha} aria-label={`Editar la ficha de ${nombre}`} title="Nombre, tipo y si está activo" className="grid h-10 w-9 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil className="h-4 w-4" /></button>}
      </span>
    </li>
  );
}

function PorMes({ datos, onUsar }: { datos: PreciosPorMes; onUsar: (fila: PreciosPorMes["filas"][number]) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead><tr className="text-muted-foreground"><th className="py-2 text-left font-semibold">Precio</th>{datos.meses.map((mes) => <th key={mes} className="px-2 text-right font-semibold">{nombreMes(mes)}</th>)}<th className="pl-2 text-right font-semibold">Promedio</th></tr></thead>
        <tbody className="divide-y divide-border">
          {datos.filas.map((fila) => (
            <tr key={`${fila.tipo}-${fila.objeto_id}`}>
              <td className="py-1.5 pr-2">{fila.nombre}</td>
              {fila.cierres.map((cierre, i) => <td key={datos.meses[i]} className="px-2 text-right">{cierre === null ? <span className="text-muted-foreground" title="Todavía no se registraba">—</span> : monto(cierre)}</td>)}
              <td className="whitespace-nowrap pl-2 text-right">
                {fila.promedio === null ? <span className="text-muted-foreground">Falta un mes</span> : <><b>{monto(fila.promedio)}</b><button type="button" onClick={() => onUsar(fila)} aria-label={`Usar el promedio de ${fila.nombre}`} className="ml-1 min-h-10 rounded px-2 font-semibold text-primary hover:bg-muted">Usar</button></>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Cambio = ({ cambio }: { cambio: CambioPrecio }) => (
  <li className="flex items-center justify-between gap-3 py-2 text-sm">
    <span className="min-w-0"><b className="font-semibold">{cambio.nombre}</b><small className="block text-muted-foreground">{cuando(cambio.created_at)}{cambio.usuario_nombre && `, ${cambio.usuario_nombre}`}. {cambio.alcance === "todas" ? "Para todas" : "Solo una cotización"}</small></span>
    <b className="shrink-0 tabular-nums">{cambio.valor_anterior === null ? "Nuevo: " : `${monto(cambio.valor_anterior)} → `}{monto(cambio.valor_nuevo)}</b>
  </li>
);

export default function PreciosCostos() {
  const materiales = useMaterialesCotizador();
  const tarifas = useTarifasImpresion();
  const margenes = useMargenesComerciales();
  const parametros = useParametrosCotizador();
  const historial = useHistorialPrecios();
  const porMes = usePreciosPorMes();
  const refrescar = useRefrescarPrecios();
  const [buscar, setBuscar] = useState("");
  const [editando, setEditando] = useState<PrecioEditable | null>(null);
  const [ficha, setFicha] = useState<Ficha | null>(null);

  const consultas = [materiales, tarifas, margenes, parametros, historial, porMes];
  if (consultas.some((c) => c.isLoading)) return <p className="py-10 text-center text-sm text-muted-foreground">Cargando precios…</p>;
  if (consultas.some((c) => !c.data)) {
    return (
      <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-6 text-center text-sm">
        <p>No se pudieron cargar los precios.</p>
        <button type="button" onClick={() => consultas.forEach((c) => c.isError && void c.refetch())} className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground">Volver a intentar</button>
      </div>
    );
  }

  const deParametro = (p: NonNullable<typeof parametros.data>[number]): PrecioEditable => ({ tipo: "parametro", id: p.id, nombre: p.nombre, valor: p.valor, esFactor: p.codigo === "factor_factura" });
  const deTarifa = (t: TarifaImpresion): PrecioEditable => ({ tipo: "impresion", id: t.id, nombre: `Impresión, ${t.nombre.toLowerCase()}`, valor: t.costo_por_kg });
  const deMaterial = (m: MaterialCotizador): PrecioEditable => ({ tipo: "material", id: m.id, nombre: m.nombre, valor: m.costo_por_kg });
  const usarPromedio = (fila: PreciosPorMes["filas"][number]) => {
    const origen = fila.tipo === "material" ? materiales.data?.filter((m) => m.id === fila.objeto_id).map(deMaterial)
      : fila.tipo === "impresion" ? tarifas.data?.filter((t) => t.id === fila.objeto_id).map(deTarifa)
        : parametros.data?.filter((p) => p.id === fila.objeto_id).map(deParametro);
    if (origen?.[0]) setEditando({ ...origen[0], propuesto: String(fila.promedio) });
  };
  const gastos = ORDEN_PARAMETROS.flatMap((codigo) => parametros.data?.filter((p) => p.codigo === codigo && p.activo) ?? []);
  // «Sin impresión» no es un precio: sin colores no se cobra impresión.
  const cobradas = tarifas.data?.filter((t) => t.categoria_colores || Number(t.costo_por_kg) > 0) ?? [];
  const encontrados = materiales.data?.filter((m) => sinTildes(m.nombre).includes(sinTildes(buscar.trim()))) ?? [];
  const cerrarFicha = () => setFicha(null);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <Tarjeta titulo="Gastos por kilo y factura" ayuda="Valen para todas las cotizaciones nuevas.">
          <ul className="divide-y divide-border">{gastos.map((p) => <Fila key={p.id} nombre={p.nombre} valor={monto(p.valor)} onCambiar={() => setEditando(deParametro(p))} />)}</ul>
        </Tarjeta>
        <Tarjeta titulo="Impresión (Bs por kilo y por cara)" ayuda="Según cuántos colores lleva cada cara." agregar="Agregar" onAgregar={() => setFicha({ de: "tarifa", fila: null })}>
          <ul className="divide-y divide-border">{cobradas.map((t) => <Fila key={t.id} nombre={t.categoria_colores ? t.nombre : `${t.nombre} (falta decir cuántos colores)`} valor={monto(t.costo_por_kg)} activo={t.activo} onCambiar={() => setEditando(deTarifa(t))} onFicha={() => setFicha({ de: "tarifa", fila: t })} />)}</ul>
        </Tarjeta>
        <Tarjeta titulo="Tipos de cliente" ayuda="Cada uno pone su margen de ganancia." agregar="Agregar" onAgregar={() => setFicha({ de: "margen", fila: null })}>
          <ul className="divide-y divide-border">{margenes.data?.map((m) => <Fila key={m.id} nombre={m.nombre} valor={`${numero(m.porcentaje)} %`} activo={m.activo} onFicha={() => setFicha({ de: "margen", fila: m })} />)}</ul>
        </Tarjeta>
        <Tarjeta titulo="Materiales y colores (Bs por kilo)" ayuda="El precio que toma cada material." agregar="Agregar" onAgregar={() => setFicha({ de: "material", fila: null })}>
          <div className="relative mb-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="search" value={buscar} onChange={(event) => setBuscar(event.target.value)} placeholder="Buscar color o material" aria-label="Buscar color o material" className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </div>
          <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto pr-1">
            {encontrados.map((m) => <Fila key={m.id} nombre={m.nombre} valor={dinero(Number(m.costo_por_kg))} activo={m.activo} onCambiar={() => setEditando(deMaterial(m))} onFicha={() => setFicha({ de: "material", fila: m })} />)}
            {encontrados.length === 0 && <li className="py-4 text-sm text-muted-foreground">Ningún material con ese nombre.</li>}
          </ul>
        </Tarjeta>
      </div>
      <div className="space-y-5">
        <Tarjeta titulo="Cómo se movió cada mes" ayuda="Valor con el que cerró cada mes. El promedio usa los dos últimos.">
          {porMes.data && <PorMes datos={porMes.data} onUsar={usarPromedio} />}
          <p className="mt-2 text-sm text-muted-foreground">Un material aparece aquí cuando su precio cambia para todas.</p>
        </Tarjeta>
        <Tarjeta titulo="Cambios registrados" ayuda="Nadie los puede borrar ni editar.">
          {historial.data?.cambios.length ? (
            <ul className="max-h-[36rem] divide-y divide-border overflow-y-auto pr-1">{historial.data.cambios.map((cambio) => <Cambio key={cambio.id} cambio={cambio} />)}</ul>
          ) : <p className="py-3 text-sm text-muted-foreground">Todavía no se cambió ningún precio.</p>}
          {historial.data && historial.data.total > historial.data.cambios.length && <p className="mt-2 text-sm text-muted-foreground">Se muestran los {historial.data.cambios.length} más recientes de {historial.data.total}.</p>}
        </Tarjeta>
      </div>

      {editando && <CambiarPrecioModal precio={editando} onClose={() => setEditando(null)} />}
      <MaterialCotizadorModal open={ficha?.de === "material"} material={ficha?.de === "material" ? ficha.fila : null} onClose={cerrarFicha} onSuccess={() => void refrescar()} />
      <TarifaImpresionModal open={ficha?.de === "tarifa"} tarifa={ficha?.de === "tarifa" ? ficha.fila : null} onClose={cerrarFicha} onSuccess={() => void refrescar()} />
      <MargenComercialModal open={ficha?.de === "margen"} margen={ficha?.de === "margen" ? ficha.fila : null} onClose={cerrarFicha} onSuccess={() => void refrescar()} />
    </div>
  );
}
