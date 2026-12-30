/**
 * Anotar producción: la hoja de trabajo que llena el operador en Extrusión, Flexografía, Refilado y Confección.
 * Se entra por las máquinas del área; al abrir una se ve solo su trabajo, con las demás máquinas arriba para cambiar.
 * A Flexografía solo llegan los ID con impresión y a Refilado los que se cortan a medida: así lo decide su ruta.
 */
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { CATEGORIA } from "@/app/config/categorias";
import { LoadingState } from "@/components/ui/States";
import { useListaDetalle } from "@/hooks/usePosicion";
import { useEjecucion } from "../ejecucion/ejecucion.hooks";
import { mensajeError } from "../programacion/programacion.model";
import { HojaTrabajo } from "./HojaTrabajo";
import { useTurno } from "./registro.api";
import { AREAS, estadoDe, hora, tarjetasDe, trabajosDe, type Trabajo } from "./registro.model";
import { Tarjetas } from "./Tarjetas";
import { guardarUltima, leerUltima } from "./ultima";
import "../pedidos-ids/pedidos-ids.css";
import "../programacion/programacion.css";
import "../ejecucion/ejecucion.css";
import "../listas.css";
import "./registro.css";

export default function RegistroPage() {
  const [params, setParams] = useSearchParams();
  const q = useEjecucion();
  const turno = useTurno().data;
  /** Se lee al entrar: si cambiara al abrir otra máquina, las tarjetas se moverían bajo el dedo. */
  const [ultima] = useState(leerUltima);
  const area = AREAS.find(a => a.clave === (params.get("area") ?? ultima.area)) ?? AREAS[0];
  const ids = useMemo(() => q.data?.ids ?? [], [q.data]);
  const trabajos = useMemo(() => trabajosDe(ids, area.clave), [ids, area.clave]);
  // Una etapa recién terminada sale de las tarjetas, pero su hoja sigue abierta.
  const pedida = Number(params.get("etapa")) || null;
  const abierta = ids.flatMap(id => id.operaciones).find(o => o.id === pedida && o.clave === area.clave);
  const { detalle } = useListaDetalle(abierta?.id ?? null, !q.isLoading);

  if (q.isLoading) return <LoadingState message="Cargando trabajos…" />;

  const elegir = (t: Trabajo) => {
    guardarUltima(area.clave, t.etapa.equipo.codigo);
    setParams({ area: area.clave, etapa: String(t.etapa.id) });
  };
  const volver = () => setParams({ area: area.clave });
  const maquinasDe = (clave: typeof area.clave) => tarjetasDe(trabajosDe(ids, clave), turno?.areas[clave] ?? []);
  const maquinas = maquinasDe(area.clave);
  const conTrabajo = maquinas.filter(m => m.trabajos.length > 0);
  const chipTurno = turno && <span className="reg-turno"><b>Turno {turno.turno === "diurno" ? "de día" : "de noche"}</b>, hasta las {hora(turno.fin)}</span>;

  return (
    <main ref={detalle} className={`${CATEGORIA.produccion} pid prg reg reg-anotar pagina-larga mx-auto w-full max-w-[1400px]`}>
      <header className="pid-top reg-top">
        {abierta && <button type="button" className="reg-boton" onClick={volver}>‹ Máquinas</button>}
        <h1 className="pid-title">{abierta ? abierta.equipo.codigo : "Anotar producción"}</h1>
        {chipTurno}
      </header>
      {q.error && <div className="pid-banner error" role="alert">{mensajeError(q.error)}</div>}

      {abierta ? (
        <>
          {conTrabajo.length > 1 && (
            <nav className="reg-cambiar" aria-label={`Máquinas de ${area.nombre} con trabajo`}>
              {conTrabajo.map(m => {
                const sel = m.codigo === abierta.equipo.codigo;
                const estado = estadoDe(m.trabajos[0]);
                return (
                  <button key={m.codigo} ref={sel ? el => el?.scrollIntoView?.({ block: "nearest", inline: "center" }) : undefined} type="button" className={`reg-opcion${sel ? " sel" : ""}`} aria-pressed={sel}
                    aria-label={`${m.codigo}, ${estado.label}`} onClick={() => elegir(m.trabajos[0])}>
                    <i className={`reg-punto ${estado.tono}`} aria-hidden="true" />{m.codigo}
                  </button>
                );
              })}
            </nav>
          )}
          <HojaTrabajo key={abierta.id} etapa={abierta.id} area={area.clave} onVolver={volver} onElegir={elegir}
            siguientes={trabajos.filter(t => t.etapa.equipo.codigo === abierta.equipo.codigo && t.etapa.id !== abierta.id)} />
        </>
      ) : (
        <>
          <nav className="prg-tabs" aria-label="Áreas de producción">
            {AREAS.map(a => (
              <button key={a.clave} type="button" className={`prg-tab${a.clave === area.clave ? " sel" : ""}`} aria-pressed={a.clave === area.clave} onClick={() => { guardarUltima(a.clave); setParams({ area: a.clave }, { replace: true }); }}>
                {a.nombre} <span className="reg-cuenta">({maquinasDe(a.clave).length})</span>
              </button>
            ))}
          </nav>
          <div className="reg-cuerpo">
            {maquinas.length > 0
              ? <Tarjetas key={area.clave} area={area.clave} nombre={area.nombre} trabajos={trabajos} turno={turno} mia={ultima.maquinas?.[area.clave]} onElegir={elegir} />
              : !(q.error && !ids.length) && <p className="pid-empty">No hay trabajos en {area.nombre}.</p>}
            {maquinas.length > 0 && !trabajos.length && area.clave !== "extrusion" && area.clave !== "confeccion" && (
              <p className="reg-nota">{area.clave === "flexografia" ? "Aquí solo aparecen los ID con impresión." : "Aquí solo aparecen los ID con «Cortar a medida» en el pedido."}</p>
            )}
          </div>
        </>
      )}
    </main>
  );
}
