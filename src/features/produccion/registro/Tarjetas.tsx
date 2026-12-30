/** Entrada de Anotar producción: el resumen del turno y una tarjeta por máquina del área, también las que están libres. */
import { useState } from "react";

import { nombreProducto } from "../ejecucion/ejecucion.model";
import { fmt, num } from "../programacion/programacion.model";
import { Barra } from "./Barra";
import { corto, estadoDe, hora, tarjetasDe, type Tarjeta, type Trabajo } from "./registro.model";
import type { AreaRegistro, MaquinaTurno, Turno } from "./registro.types";

type Filtro = "trabajando" | "parada";

const SIN_USO: Record<string, string> = { mantenimiento: "En mantenimiento", fuera_servicio: "Fuera de servicio" };

/** Lo que conviene saber antes de abrirla. */
function nota(t: Trabajo, maquina: MaquinaTurno | undefined, turno: Turno | undefined): string {
  const { etapa: o, id } = t;
  if (o.detenida) {
    const parada = turno?.paradas.find(p => p.etapa === o.id);
    return parada ? `${parada.motivo}, desde las ${hora(parada.inicio)}` : "Ábrela para volver a arrancar";
  }
  if (o.paso === "recibir") return `Vienen ${fmt(o.wip.por_recibir, 2)} kg en camino`;
  if (o.paso === "esperar") return "El área anterior todavía no entregó nada";
  if (o.paso === "iniciar") return o.mezcla?.impide_iniciar ?? id.bloqueo ?? (o.ocupada_por ? `Espera a que termine ${o.ocupada_por}` : "Lista para iniciar");
  if (!maquina) return "";
  return num(maquina.kg) > 0 ? `${fmt(maquina.kg, 2)} kg en este turno` : "Todavía nada en este turno";
}

function Maquina({ tarjeta: { codigo, trabajos, maquina }, mia, turno, onElegir }: {
  tarjeta: Tarjeta;
  mia: boolean;
  turno: Turno | undefined;
  onElegir: (trabajo: Trabajo) => void;
}) {
  const t = trabajos[0] as Trabajo | undefined;
  const sinUso = maquina && SIN_USO[maquina.estado];
  const estado = t ? estadoDe(t) : { label: sinUso ?? "Sin trabajo", tono: "neutral", toca: false };
  const pendiente = num(t?.fase?.pendiente_kg);
  return (
    <section className={`pid-card reg-maquina ${estado.tono}`} aria-label={codigo}>
      <div className="reg-linea">
        <h2>{codigo}</h2>
        <span className={`pid-badge ${estado.tono}`}>{estado.label}</span>
      </div>
      {mia && <p className="reg-nota">La última que usaste</p>}
      {t ? (
        <>
          <p><b className="reg-id">{t.id.orden_produccion.numero}</b>{t.id.producto && ` · ${nombreProducto(t.id.producto)}`}</p>
          {t.fase?.objetivo_kg && (
            <>
              <div className="reg-linea">
                <span><b className="reg-hecho">{corto(t.fase.hecho_kg)}</b> de {corto(t.fase.objetivo_kg)} kg</span>
                <b>{pendiente > 0 ? `Faltan ${corto(pendiente)} kg` : "Completo"}</b>
              </div>
              <Barra avance={t.fase.avance} />
            </>
          )}
          <p className="reg-nota">{nota(t, maquina, turno)}</p>
          {trabajos.length > 1 && <p className="reg-nota">Después sigue {trabajos[1].id.orden_produccion.numero}{trabajos.length > 2 && ` y ${trabajos.length - 2} más`}</p>}
          <button type="button" className={`reg-boton${estado.toca ? " verde" : ""}`} aria-label={`Abrir ${codigo}`} onClick={() => onElegir(t)}>Abrir máquina</button>
        </>
      ) : <p className="reg-nota reg-libre">No tiene trabajo por hacer</p>}
    </section>
  );
}

export function Tarjetas({ area, nombre, trabajos, turno, mia, onElegir }: {
  area: AreaRegistro;
  nombre: string;
  trabajos: Trabajo[];
  /** undefined mientras carga o si falló: se trabaja igual, sin las máquinas libres ni los kilos del turno. */
  turno: Turno | undefined;
  /** Código de la última máquina usada en este equipo. */
  mia: string | undefined;
  onElegir: (trabajo: Trabajo) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro | null>(null);

  const maquinas = turno?.areas[area] ?? [];
  const esta = (t: Tarjeta, f: Filtro) => t.trabajos.some(({ etapa }) => (f === "parada" ? etapa.detenida : etapa.paso === "producir" && !etapa.detenida));
  const todas = tarjetasDe(trabajos, maquinas);
  const filtradas = tarjetasDe(trabajos, maquinas, busqueda).filter(t => !filtro || esta(t, filtro));
  // La de siempre va primero, para no buscarla entre muchas.
  const tarjetas = [...filtradas.filter(t => t.codigo === mia), ...filtradas.filter(t => t.codigo !== mia)];
  const cuantas = (f: Filtro) => todas.filter(t => esta(t, f)).length;
  const suma = (campo: "kg" | "piezas") => maquinas.reduce((total, m) => total + num(m[campo]), 0);

  const boton = (clave: Filtro, titulo: string) => (
    <button type="button" className={`reg-cifra ${clave}${filtro === clave ? " sel" : ""}`} aria-pressed={filtro === clave} onClick={() => setFiltro(filtro === clave ? null : clave)}>
      <span>{titulo}</span><b className={cuantas(clave) ? undefined : "cero"}>{cuantas(clave)}</b>
    </button>
  );

  return (
    <>
      <div className="reg-cifras" role="group" aria-label={`Resumen de ${nombre}`}>
        {boton("trabajando", "Trabajando")}
        {boton("parada", "Paradas")}
        <div className="reg-cifra"><span>{area === "confeccion" ? "Paquetes del turno" : "Bobinas del turno"}</span><b>{turno ? fmt(suma("piezas"), 0) : "—"}</b></div>
        <div className="reg-cifra"><span>Kilos del turno</span><b>{turno ? fmt(suma("kg"), 2) : "—"}</b></div>
      </div>
      <div className="reg-busca">
        <input className="pid-input reg-buscar" type="search" placeholder="Buscar máquina o ID" aria-label="Buscar máquina, ID, cliente o producto" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
        {(filtro || busqueda) && <button type="button" className="reg-boton" onClick={() => { setFiltro(null); setBusqueda(""); }}>Ver todas</button>}
      </div>
      <div className="reg-tarjetas" role="group" aria-label={`Máquinas de ${nombre}`}>
        {tarjetas.map(t => <Maquina key={t.codigo} tarjeta={t} mia={t.codigo === mia} turno={turno} onElegir={onElegir} />)}
      </div>
      {!tarjetas.length && <p className="pid-empty">Ninguna máquina ni ID coincide en {nombre}.</p>}
    </>
  );
}
