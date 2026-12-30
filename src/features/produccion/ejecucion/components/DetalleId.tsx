import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { fmt, mensajeError, num } from "../../programacion/programacion.model";
import { Barra } from "../../registro/Barra";
import { mayuscula } from "../../registro/registro.model";
import { ejecucionApi } from "../ejecucion.api";
import { useAccionEjecucion, useIdEjecucion } from "../ejecucion.hooks";
import { etapasPrevias, kilosDelId, leToca, nombreProducto, nombresEtapas, procesosJuntos, rutaCompleta, tareaDe, TONO_GRUPO } from "../ejecucion.model";
import type { IdEjecucionDetalle, OperacionDetalle, ProcesosRuta, Respuesta } from "../ejecucion.types";
import { AvisoBloqueo } from "./AvisoBloqueo";
import { Datos } from "./Datos";
import { Etapa } from "./Etapa";
import { SelectMaquina } from "./SelectMaquina";

/** Por dónde va el ID: cada área de su ruta y, al final, Almacenes. */
function Camino({ id: d }: { id: IdEjecucionDetalle }) {
  const ultima = d.operaciones.at(-1);
  const aceptado = num(ultima?.wip.aceptado);
  const objetivo = num(d.kg_objetivo);
  const almacenes = d.paso === "completada" ? 100 : objetivo > 0 ? (aceptado / objetivo) * 100 : 0;
  const pasos = d.operaciones.length
    ? d.operaciones.map((o, i) => {
      const fase = d.fases?.[i];
      return { nombre: o.etapa, avance: fase?.avance, detalle: num(fase?.hecho_kg) > 0 ? `${fmt(fase!.hecho_kg, 0)} kg` : o.equipo.codigo, actual: o.id === d.operacion_actual };
    })
    : (d.ruta ?? []).map(nombre => ({ nombre, avance: 0, detalle: "Sin máquina", actual: false }));
  return (
    <ol className="eje-camino" aria-label="Recorrido">
      {[...pasos, { nombre: "Almacenes", avance: almacenes, detalle: aceptado > 0 ? `${fmt(aceptado, 0)} kg` : "Al final", actual: false }].map(p => (
        <li key={p.nombre} className={p.actual ? "actual" : undefined} aria-current={p.actual ? "step" : undefined}>
          <Barra avance={p.avance} /><b>{p.nombre}</b><small>{p.detalle}</small>
        </li>
      ))}
    </ol>
  );
}

/** La ruta en una línea. El refilado y el rebobinado van marcados: son procesos, no áreas. */
function Ruta({ etapas, procesos }: { etapas: string[]; procesos?: ProcesosRuta | null }) {
  const pasos = rutaCompleta(etapas, procesos);
  return (
    <p className="eje-ruta" aria-label="Ruta">
      {pasos.length ? pasos.map((p, i) => (
        <span key={p.nombre}>{i > 0 && "→ "}{p.proceso ? <span className="pid-badge en_curso">{p.nombre}</span> : <b>{p.nombre}</b>}</span>
      )) : <b>Una ruta sin definir</b>}
    </p>
  );
}

/** El Jefe revisa la ruta antes de aprobarla: qué procesos lleva y en qué máquina va cada etapa. */
function AprobarRuta({ id: d, ocupado, onMaquina, onAprobar }: {
  id: IdEjecucionDetalle;
  ocupado: boolean;
  onMaquina: (operacion: number, equipo: number) => void;
  onAprobar: (procesos?: ProcesosRuta) => void;
}) {
  const [procesos, setProcesos] = useState(d.procesos ?? undefined);
  const etapas = nombresEtapas(d);
  // Con corte a medida, Refilado ya es una etapa.
  const elegibles = ([["refilado", "Refilado"], ["rebobinado", "Rebobinado"]] as const).filter(([, nombre]) => !etapas.includes(nombre));
  const juntos = elegibles.length === 2 && procesosJuntos(procesos);
  const cambio = elegibles.some(([clave]) => procesos?.[clave] !== d.procesos?.[clave])
    || (juntos && Boolean(procesos?.rebobinado_primero) !== Boolean(d.procesos?.rebobinado_primero));
  return (
    <>
      <p>Mira si la ruta y las máquinas están bien. Si algo no va, cámbialo aquí.</p>
      <Ruta etapas={etapas} procesos={procesos} />
      {procesos && (
        <div className="eje-campos">
          {elegibles.map(([clave, nombre]) => (
            <label key={clave} className="eje-campo">
              <span>{nombre}</span>
              <select className="pid-select" value={procesos[clave]} disabled={ocupado} onChange={e => setProcesos({ ...procesos, [clave]: e.target.value })}>
                <option value="">No lleva</option>
                {etapasPrevias(etapas).map(([etapa, texto]) => <option key={etapa} value={etapa}>Después de {texto}</option>)}
                {clave === "rebobinado" && (d.dos_caras || d.procesos?.rebobinado === "flexografia_cara_1") && <option value="flexografia_cara_1">Entre cara 1 y cara 2 de Flexografía</option>}
              </select>
            </label>
          ))}
        </div>
      )}
      {procesos && juntos && (
        <div className="reg-pregunta" role="group" aria-label="¿Cuál va primero?">
          <span>¿Cuál va primero?</span>
          <div className="reg-chips">
            {([["Refilado", false], ["Rebobinado", true]] as const).map(([nombre, primero]) => {
              const elegido = Boolean(procesos.rebobinado_primero) === primero;
              return <button key={nombre} type="button" className={`reg-chip${elegido ? " sel" : ""}`} aria-pressed={elegido} disabled={ocupado} onClick={() => setProcesos({ ...procesos, rebobinado_primero: primero })}>{nombre}</button>;
            })}
          </div>
        </div>
      )}
      {cambio && <p className="reg-nota">Al aprobar, la orden de trabajo se actualiza con esta ruta.</p>}
      {d.operaciones.map(o => <SelectMaquina key={o.id} operacion={o} ocupado={ocupado} onCambiar={onMaquina} />)}
      <button type="button" className="reg-boton verde" disabled={ocupado} onClick={() => onAprobar(cambio ? procesos : undefined)}>Aprobar ruta</button>
    </>
  );
}

/** Etapas con algo por hacer: primero la que manda el paso del ID. Dos pueden estar en marcha a la vez. */
function etapasPorHacer(d: IdEjecucionDetalle): OperacionDetalle[] {
  if (["crear_ruta", "aprobar", "completada"].includes(d.paso)) return [];
  const actual = (o: OperacionDetalle) => o.id === d.operacion_actual;
  return d.operaciones
    .filter(o => actual(o) || (o.paso !== null && o.paso !== "esperar") || o.wip.puede_entregar || (o.wip.a_almacenes && num(o.wip.en_transito) > 0))
    .sort((a, b) => Number(actual(b)) - Number(actual(a)));
}

/** Un ID: por dónde va, lo que toca ahora y, a pedido, el resto de los datos. */
export function DetalleId({ id, onVolver, onReporte }: { id: number; onVolver: () => void; onReporte: () => void }) {
  const q = useIdEjecucion(id);
  const accion = useAccionEjecucion();
  /** `antes`: a quién le tocaba al empezar la acción, para decir si ahora le toca a otro. */
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string; antes?: string } | null>(null);
  const aviso = useRef<HTMLDivElement>(null);
  const d = q.data;

  // En el celular el botón queda más abajo que el aviso y no se vería.
  useEffect(() => { if (mensaje) aviso.current?.scrollIntoView?.({ block: "nearest" }); }, [mensaje]);

  const volver = <button type="button" className="reg-enlace reg-volver" onClick={onVolver}>‹ Todos los trabajos</button>;
  if (!d) {
    return (
      <div className="eje-detalle">
        {volver}
        {q.error
          ? <div className="pid-banner error" role="alert">{mensajeError(q.error)}</div>
          : <p className="pid-empty">Cargando…</p>}
      </div>
    );
  }

  const tarea = tareaDe(d);
  const listo = (texto: string) => setMensaje({ tipo: "ok", texto, antes: tarea.quien });
  /** Devuelve true si la acción se completó, para que el formulario se cierre. */
  const ejecutar = async (fn: () => Promise<Respuesta>) => {
    setMensaje(null);
    try {
      listo((await accion.mutateAsync(fn)).mensaje);
      return true;
    } catch (error) {
      setMensaje({ tipo: "error", texto: mensajeError(error) });
      return false;
    }
  };
  const ocupado = accion.isPending;
  const cambiarMaquina = (operacion: number, equipo: number) => void ejecutar(() => ejecucionApi.cambiarMaquina(operacion, equipo));
  const sinEmpezar = d.paso === "crear_ruta" || d.paso === "aprobar";

  return (
    <div className="eje-detalle">
      {volver}
      <section className="pid-card reg-tarjeta" aria-label="Trabajo">
        <div className="eje-reporte">
          <div>
            <p className="reg-nota">{[d.pedido?.cliente, d.pedido?.numero, kilosDelId(d)].filter(Boolean).join(" · ")}</p>
            <h2>{[d.orden_produccion.numero, nombreProducto(d.producto)].join(" · ")}</h2>
          </div>
          {d.operaciones.length > 0 && <button type="button" className="pid-btn" onClick={onReporte}>Reporte de producción</button>}
        </div>
        <Camino id={d} />
        {!sinEmpezar && (d.procesos?.refilado || d.procesos?.rebobinado) && <Ruta etapas={nombresEtapas(d)} procesos={d.procesos} />}
      </section>

      {mensaje && (
        <div ref={aviso} className={`pid-banner reg-aviso ${mensaje.tipo}`} role={mensaje.tipo === "error" ? "alert" : "status"}>
          {mensaje.texto}{mensaje.antes && mensaje.antes !== tarea.quien && tarea.grupo !== "terminado" && ` Ahora ${leToca(tarea)}.`}
        </div>
      )}

      {(sinEmpezar || d.paso === "completada") && (
        <section className="pid-card reg-tarjeta eje-ahora" aria-label="Lo que toca ahora">
          <div>
            <span className={`pid-badge ${TONO_GRUPO[tarea.grupo]}`}>{d.paso === "completada" ? tarea.quien : mayuscula(leToca(tarea))}</span>
            <h2>{tarea.titulo}</h2>
          </div>
          {d.paso === "completada" && <p>No queda nada por hacer.</p>}
          {d.paso === "crear_ruta" && (
            <>
              <Ruta etapas={nombresEtapas(d)} procesos={d.procesos} />
              <p>Se pone la máquina del Plan semanal o, si no hay, la recomendada por viabilidad.</p>
              {d.puede_gestionar
                ? <button type="button" className="reg-boton verde" disabled={ocupado} onClick={() => void ejecutar(() => ejecucionApi.crearRuta(id))}>Crear ruta</button>
                : <p className="reg-nota">La crea el Jefe de Producción.</p>}
            </>
          )}
          {d.paso === "aprobar" && (d.puede_gestionar ? (
            <AprobarRuta
              key={id} id={d} ocupado={ocupado} onMaquina={cambiarMaquina}
              onAprobar={procesos => void ejecutar(() => (procesos ? ejecucionApi.aprobarRuta(id, procesos) : ejecucionApi.aprobarRuta(id)))}
            />
          ) : <><Ruta etapas={nombresEtapas(d)} procesos={d.procesos} /><p className="reg-nota">La aprueba el Jefe de Producción.</p></>)}
          {sinEmpezar && <AvisoBloqueo bloqueo={d.bloqueo} ordenId={id} pedidoId={d.pedido?.id} />}
        </section>
      )}

      {etapasPorHacer(d).map(o => <Etapa key={o.id} id={d} operacion={o} ocupado={ocupado} ejecutar={ejecutar} onHecho={listo} />)}

      {d.operaciones.map(o => num(o.wip.por_procesar) < 0 && (
        <p key={o.id} className="eje-atencion">{o.etapa}: se registraron {fmt(-num(o.wip.por_procesar), 2)} kg más de los recibidos. Revisa los registros o las entregas.</p>
      ))}
      {d.operaciones.map(o => num(o.wip.por_aclarar) > 0 && (
        <p key={o.id} className="eje-atencion">Al recibir faltaron {fmt(o.wip.por_aclarar, 2)} kg por aclarar. <Link className="pid-link" to="/produccion/nepa">Aclarar en NEPA</Link></p>
      ))}
      {d.operaciones.flatMap(o => o.wip.de_paso.map(p => (
        <p key={`${o.id}-${p.area.id}-${p.sin_procesar}`} className="eje-atencion">
          {fmt(p.kg, 2)} kg de {o.etapa} están {p.previsto ? `en ${p.area.nombre}, como pide la ruta` : p.agregado ? `en ${p.area.nombre}: ${p.motivo}` : `fuera de la ruta, en ${p.area.nombre}: ${p.motivo}`}. <Link className="pid-link" to="/produccion/wip">Ver en WIP</Link>
        </p>
      )))}
      {d.sin_kg_objetivo && <p className="eje-atencion">El producto no tiene peso: el avance de las etapas en kg se muestra como «—» hasta que se cargue.</p>}

      <Datos id={d} ocupado={ocupado} onMaquina={cambiarMaquina} />
    </div>
  );
}
