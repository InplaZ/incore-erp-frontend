/**
 * Revisión técnica — el Jefe de Producción aprueba u observa los productos nuevos de una cotización.
 * Se trabaja como una cola: a la izquierda lo que falta, a la derecha la ficha con su decisión.
 */
import { useId, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Check, ChevronRight, RefreshCw, Search, X } from "lucide-react";

import { CATEGORIA } from "@/app/config/categorias";
import { useAuthStore } from "@/app/store/auth.store";
import Button from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/States";
import type { RevisionTecnicaOferta, RevisionTecnicaProducto } from "@/features/comercial/comercial.types";
import { MotivosNoViable } from "@/features/viabilidad/requerimientos/ViabilidadPreviaPanel";
import { useListaDetalle } from "@/hooks/usePosicion";
import { formatDateTime, timeAgo } from "@/utils";
import { mensajeError } from "./programacion/programacion.model";
import { useEvaluarProductoRevision, useRevisionTecnica, useRevisionesTecnicas } from "./revision-tecnica.hooks";
import { FILTROS, clienteDe, enFiltro, esHistorial, fichaDe, filtrarRevisiones, pendientesDe, porEvaluar, seEvalua, tituloDe, versionDe, type FiltroRevision } from "./revision-tecnica.model";
import "./listas.css";

type Resultado = "aprobar" | "observar";

const ESTADOS = {
  pendiente: { label: "Pendiente", clase: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300" },
  observado: { label: "Observado", clase: "bg-orange-100 text-orange-900 dark:bg-orange-400/15 dark:text-orange-300" },
  aprobado: { label: "Aprobado", clase: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300" },
} as const;

function dinero(r: RevisionTecnicaOferta) {
  const origen = r.cotizacion ?? r.version_aceptada;
  if (!origen) return "";
  return `${origen.moneda === "BOB" ? "Bs" : "USD"} ${Number(origen.precio_total).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function RevisionTecnicaPage() {
  const { data, isLoading, error, refetch, isFetching } = useRevisionesTecnicas();
  const revisiones = useMemo(() => data ?? [], [data]);
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState<FiltroRevision>("por_evaluar");
  const [busqueda, setBusqueda] = useState("");
  const [borradores, setBorradores] = useState<Record<number, string>>({});
  const [hecho, setHecho] = useState<string | null>(null);
  const evaluar = useEvaluarProductoRevision();
  const puedeEvaluar = useAuthStore(state =>
    state.roles.some(role => role.name === "Jefe de Producción") && state.hasPermission("evaluate_revisiontecnicaoferta"));

  const visibles = useMemo(() => filtrarRevisiones(revisiones, filtro, busqueda), [revisiones, filtro, busqueda]);

  // `revision` llega en el enlace del aviso o al elegir en la lista. En la computadora, sin elegir, se abre la primera
  // y se queda ahí aunque al evaluarla salga del filtro: la pantalla nunca cambia sola de revisión.
  const elegida = Number(params.get("revision")) || null;
  const [primera, setPrimera] = useState<number | null>(null);
  if (visibles.length > 0 && !revisiones.some(r => r.id === primera)) setPrimera(visibles[0].id);
  const abiertaId = elegida ?? primera;
  // El motivo de «no viable» solo viene al abrir la revisión. Un aviso también puede llevar a una que no está en la lista.
  const completa = useRevisionTecnica(data ? abiertaId : null);
  const abierta = completa.data ?? revisiones.find(r => r.id === abiertaId);
  const siguiente = filtrarRevisiones(revisiones, "por_evaluar", "").find(r => r.id !== abierta?.id);

  const { lista, detalle } = useListaDetalle(elegida, !isLoading);
  const elegir = (id: number | null) => {
    setHecho(null);
    setParams(id ? { revision: String(id) } : {});
  };
  const filtrar = (nuevo: FiltroRevision) => {
    setFiltro(nuevo);
    setPrimera(null);
    elegir(null);
  };

  const enviar = async (producto: RevisionTecnicaProducto, resultado: Resultado) => {
    if (!abierta) return;
    const quedan = abierta.productos.filter(p => p.estado === "pendiente" && p.id !== producto.id).length;
    await evaluar.mutateAsync({ productoId: producto.id, resultado, observacion: (borradores[producto.id] ?? "").trim() });
    setBorradores(actuales => ({ ...actuales, [producto.id]: "" }));
    setHecho(`${producto.producto.nombre ?? "Producto"}: ${resultado === "aprobar" ? "aprobado" : "observado"}. ${quedan === 0 ? "Revisión terminada." : quedan === 1 ? "Falta 1 producto." : `Faltan ${quedan} productos.`}`);
  };

  if (isLoading) return <LoadingState message="Cargando revisiones técnicas…" />;

  // Con poco ancho se ve una cosa a la vez: la lista o la revisión elegida.
  const soloLista = elegida ? "max-lg:hidden" : "";

  return (
    <main className={`${CATEGORIA.produccion} pagina-larga mx-auto w-full max-w-[1500px] space-y-3 text-foreground`}>
      <header className={`flex flex-wrap items-center gap-x-5 gap-y-2 ${soloLista}`}>
        <h1 className="text-xl font-bold">Revisión técnica</h1>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Mostrar">
          {FILTROS.map(f => (
            <button
              key={f.filtro}
              type="button"
              aria-pressed={filtro === f.filtro}
              onClick={() => filtrar(f.filtro)}
              className={`h-9 rounded-md px-3 text-sm font-medium transition ${filtro === f.filtro ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {f.label} <span className="tabular-nums">({revisiones.filter(r => enFiltro(r, f.filtro)).length})</span>
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 max-sm:basis-full">
          <label className="relative min-w-0 flex-1 sm:max-w-72">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Cliente, cotización o producto"
              aria-label="Buscar cliente, cotización o producto"
              className="h-9 w-full rounded-md border border-border bg-card pl-8 pr-2 text-sm"
            />
          </label>
          <Button variant="outline" size="sm" aria-label="Actualizar" title="Actualizar" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">No se pudieron cargar las revisiones. {mensajeError(error)}</p>}

      {hecho && (
        <div role="status" className="aviso-fijo flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white">
          <span className="flex min-w-0 flex-1 items-center gap-2"><Check className="h-4 w-4 shrink-0" />{hecho}</span>
          {siguiente && abierta && pendientesDe(abierta) === 0 && (
            <button type="button" onClick={() => elegir(siguiente.id)} className="flex h-8 items-center gap-1 rounded-md bg-white/15 px-3 hover:bg-white/25">
              Siguiente: {tituloDe(siguiente)}<ChevronRight className="h-4 w-4" />
            </button>
          )}
          <button type="button" aria-label="Cerrar aviso" onClick={() => setHecho(null)} className="rounded p-1.5 hover:bg-white/15"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
        <section
          ref={lista}
          aria-label="Lista de revisiones"
          className={`divide-y divide-border overflow-hidden rounded-lg border border-border bg-card lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto ${soloLista}`}
        >
          {visibles.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {busqueda.trim() ? "Nada coincide con la búsqueda." : filtro === "por_evaluar" ? "Estás al día: no hay productos por evaluar." : "No hay revisiones aquí."}
            </p>
          )}
          {visibles.map(r => <FilaRevision key={r.id} revision={r} activa={r.id === abierta?.id} onElegir={() => elegir(r.id)} />)}
        </section>

        <div ref={detalle} className={`min-w-0 ${elegida ? "" : "max-lg:hidden"}`}>
          {elegida && <button type="button" onClick={() => elegir(null)} className="mb-2 h-9 text-sm font-medium text-primary lg:hidden">‹ Todas las revisiones</button>}
          {abierta ? (
            <DetalleRevision
              key={abierta.id}
              revision={abierta}
              borradores={borradores}
              onBorrador={(id, valor) => setBorradores(actuales => ({ ...actuales, [id]: valor }))}
              guardando={evaluar.isPending}
              puedeEvaluar={puedeEvaluar}
              onEnviar={enviar}
            />
          ) : elegida && (
            <p className="py-6 text-center text-sm text-muted-foreground">{completa.isError ? "Esta revisión ya no existe: el producto se corrigió y quedó viable." : "Cargando revisión…"}</p>
          )}
        </div>
      </div>
    </main>
  );
}

function FilaRevision({ revision: r, activa, onElegir }: { revision: RevisionTecnicaOferta; activa: boolean; onElegir: () => void }) {
  const total = r.productos.length;
  const pendientes = pendientesDe(r);
  return (
    <button
      type="button"
      data-elegida={activa}
      aria-pressed={activa}
      onClick={onElegir}
      className={`block w-full border-l-[3px] px-3 py-2 text-left text-sm transition ${activa ? "border-l-primary bg-primary/10" : "border-l-transparent hover:bg-muted"}`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="truncate font-semibold">{clienteDe(r)}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(r.created_at)}</span>
      </span>
      <span className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{tituloDe(r)} · {versionDe(r)}</span>
        {porEvaluar(r)
          ? <span className="shrink-0">{pendientes === total ? `${total} ${total === 1 ? "producto" : "productos"}` : `${total - pendientes} de ${total} listos`}</span>
          : <Estado estado={r.estado === "observada" ? "observado" : r.estado === "aprobada" ? "aprobado" : "pendiente"} />}
      </span>
    </button>
  );
}

function DetalleRevision({ revision: r, borradores, onBorrador, guardando, puedeEvaluar, onEnviar }: {
  revision: RevisionTecnicaOferta;
  borradores: Record<number, string>;
  onBorrador: (productoId: number, valor: string) => void;
  guardando: boolean;
  puedeEvaluar: boolean;
  onEnviar: (producto: RevisionTecnicaProducto, resultado: Resultado) => Promise<void>;
}) {
  const abierta = seEvalua(r);
  const aviso = !abierta
    ? esHistorial(r) ? "Hay una versión más nueva: esta queda como historial, de solo lectura." : "La cotización ya no está en borrador: solo lectura."
    : !puedeEvaluar && pendientesDe(r) > 0 ? "Solo el Jefe de Producción puede evaluar." : "";
  return (
    <section aria-label="Detalle de revisión" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h2 className="text-lg font-semibold">{clienteDe(r)}</h2>
        <p className="text-sm text-muted-foreground">
          {[`${tituloDe(r)} ${versionDe(r)}`, r.version_aceptada?.fecha_aceptacion ? `aceptada ${formatDateTime(r.version_aceptada.fecha_aceptacion)}` : `recibida ${formatDateTime(r.created_at)}`, dinero(r)].filter(Boolean).join(" · ")}
        </p>
      </div>
      {aviso && <p className="text-sm text-muted-foreground">{aviso}</p>}
      {!puedeEvaluar && r.cotizacion?.solicitud && (
        <Link to={`/requerimientos/${r.cotizacion.solicitud}?version=${r.cotizacion.version_id}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary">Abrir la oferta<ChevronRight className="h-4 w-4" /></Link>
      )}
      {r.observacion_general && <p className="whitespace-pre-wrap text-sm">{r.observacion_general}</p>}
      {r.productos.map(p => (
        <ProductoRevision
          key={p.id}
          producto={p}
          borrador={borradores[p.id] ?? ""}
          onBorrador={valor => onBorrador(p.id, valor)}
          guardando={guardando}
          evaluable={abierta && puedeEvaluar && p.estado === "pendiente"}
          onEnviar={onEnviar}
        />
      ))}
    </section>
  );
}

function ProductoRevision({ producto: p, borrador, onBorrador, guardando, evaluable, onEnviar }: {
  producto: RevisionTecnicaProducto;
  borrador: string;
  onBorrador: (valor: string) => void;
  guardando: boolean;
  evaluable: boolean;
  onEnviar: (producto: RevisionTecnicaProducto, resultado: Resultado) => Promise<void>;
}) {
  const id = useId();
  const [decision, setDecision] = useState<Resultado | null>(borrador ? "observar" : null);
  const [verFicha, setVerFicha] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  // Lo ya evaluado se pliega solo: queda a la vista lo que falta.
  const fichaVisible = verFicha ?? p.estado === "pendiente";
  const nombre = p.producto.nombre ?? "Producto";
  const decidir = (nueva: Resultado | null) => { setDecision(nueva); setError(""); };

  const enviar = async (event: FormEvent) => {
    event.preventDefault();
    if (!decision) return;
    if (decision === "observar" && !borrador.trim()) {
      setError("Escribe qué hay que corregir.");
      return;
    }
    setError("");
    try {
      await onEnviar(p, decision);
      setDecision(null);
    } catch (fallo) {
      setError(mensajeError(fallo));
    }
  };

  return (
    <article aria-labelledby={`${id}-nombre`} className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
        <div className="min-w-0 flex-1 basis-56">
          <h3 id={`${id}-nombre`} className="font-semibold">{nombre}</h3>
          <p className="text-xs text-muted-foreground">
            {[p.producto.codigo, p.producto.tipo === "solicitado" ? "Solicitado por el cliente" : "De catálogo", p.fecha_evaluacion && `evaluado ${formatDateTime(p.fecha_evaluacion)}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        {evaluable && !decision && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" aria-label={`Observar ${nombre}`} onClick={() => decidir("observar")} disabled={guardando}><AlertCircle className="h-4 w-4" />Observar</Button>
            <Button size="sm" aria-label={`Aprobar ${nombre}`} onClick={() => decidir("aprobar")} disabled={guardando}><Check className="h-4 w-4" />Aprobar</Button>
          </div>
        )}
        {!evaluable && <Estado estado={p.estado} />}
        {p.estado !== "pendiente" && (
          <button type="button" aria-expanded={fichaVisible} onClick={() => setVerFicha(!fichaVisible)} className="h-9 text-sm font-medium text-primary">
            {fichaVisible ? "Ocultar ficha" : "Ver ficha"}
          </button>
        )}
      </div>

      {p.estado !== "aprobado" && Boolean(p.motivos_no_viable?.length) && (
        <div className="border-t border-border bg-amber-50/60 px-4 py-2 dark:bg-amber-400/5"><MotivosNoViable motivos={p.motivos_no_viable!} /></div>
      )}
      {p.estado === "pendiente" && p.observacion_anterior && (
        <p className="whitespace-pre-wrap border-t border-border px-4 py-2.5 text-sm">
          <b>Observado en la V{String(p.observacion_anterior.version).padStart(2, "0")}{p.observacion_anterior.corregido ? " y corregido después" : ", sin cambios desde entonces"}: </b>{p.observacion_anterior.observacion}
        </p>
      )}
      {p.observacion_tecnica && <p className="whitespace-pre-wrap border-t border-border px-4 py-2.5 text-sm"><b>{p.estado === "observado" ? "Hay que corregir: " : "Nota: "}</b>{p.observacion_tecnica}</p>}

      {evaluable && decision && (
        <form onSubmit={enviar} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border bg-muted/60 px-4 py-2.5">
          {decision === "aprobar" ? (
            <p className="min-w-0 flex-1 basis-56 text-sm"><b>¿Aprobar este producto?</b> No se podrá cambiar después.</p>
          ) : (
            <div className="basis-full">
              <label htmlFor={`${id}-motivo`} className="text-sm font-semibold">¿Qué hay que corregir?</label>
              <span className="text-sm text-muted-foreground"> Comercial lo leerá. No se podrá cambiar después.</span>
              <textarea
                id={`${id}-motivo`}
                autoFocus
                rows={2}
                value={borrador}
                onChange={e => { onBorrador(e.target.value); setError(""); }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : undefined}
                placeholder="Ej.: el ancho supera el máximo de la extrusora"
                className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm"
              />
            </div>
          )}
          {error && <p id={`${id}-error`} role="alert" className="basis-full text-sm text-destructive">{error}</p>}
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => decidir(null)} disabled={guardando}>Cancelar</Button>
            <Button size="sm" type="submit" loading={guardando}>{decision === "aprobar" ? "Sí, aprobar" : "Enviar observación"}</Button>
          </div>
        </form>
      )}

      {fichaVisible && <Ficha producto={p.producto} />}
    </article>
  );
}

function Ficha({ producto }: { producto: RevisionTecnicaProducto["producto"] }) {
  const grupos = fichaDe(producto);
  if (grupos.length === 0) return <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">Este producto no tiene especificaciones guardadas.</p>;
  return (
    <div className="divide-y divide-border border-t border-border">
      {grupos.map(g => (
        <section key={g.titulo} aria-label={g.titulo} className="grid gap-x-4 gap-y-1 px-4 py-2 sm:grid-cols-[6rem_minmax(0,1fr)]">
          <h4 className="text-sm font-semibold">{g.titulo}</h4>
          <dl className={g.titulo === "Notas" ? "space-y-1" : "grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-x-4 gap-y-1.5"}>
            {g.datos.map((d, i) => (
              <div key={`${d.campo}-${i}`} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{d.campo}</dt>
                <dd className="whitespace-pre-wrap break-words text-sm font-medium">{d.valor}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function Estado({ estado }: { estado: keyof typeof ESTADOS }) {
  return <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${ESTADOS[estado].clase}`}>{ESTADOS[estado].label}</span>;
}
