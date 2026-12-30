import { useState, type FormEvent, type ReactNode } from "react";

import { SePasaria } from "../../registro/KilosDeMas";
import { DESPERDICIO, editable, TIPO_DE_AREA } from "../../registro/registro.model";
import type { AreaRegistro, Hoja } from "../../registro/registro.types";
import { fmt, num } from "../../programacion/programacion.model";
import { CLASIFICACIONES_MERMA, leerCantidad } from "../ejecucion.model";
import type { OperacionDetalle, RegistroMerma, RevisionCalidad } from "../ejecucion.types";
import { ElegirBobinas } from "../../wip/Bobinas";
import { useEleccion } from "../../wip/eleccion";
import { ElegirMotivo } from "../../wip/partes";

function Campo({ label, children }: { label: string; children: ReactNode }) {
  return <label className="eje-campo"><span>{label}</span>{children}</label>;
}

/** `sobrante`: kg que quedaron al terminar la etapa; solo se anota hasta ahí. */
export function FormMerma({ area, hoja, sobrante, ocupado, onEnviar }: { area: AreaRegistro; hoja: Hoja; sobrante?: string; ocupado: boolean; onEnviar: (datos: RegistroMerma) => void }) {
  const [cantidad, setCantidad] = useState(sobrante ? editable(sobrante) : "");
  const [clasificacion, setClasificacion] = useState<string>(TIPO_DE_AREA[area]);
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState("");

  const noConforme = clasificacion === "producto_no_conforme";

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const n = leerCantidad(cantidad);
    if (n === null) return setError("Escribe una cantidad mayor que 0.");
    if (sobrante && n > num(sobrante)) return setError(`Solo sobran ${fmt(sobrante, 2)} kg.`);
    setError("");
    onEnviar({ cantidad: n.toFixed(2), unidad_medida: "kg", clasificacion, observaciones: observaciones.trim() });
  };

  return (
    <form className="eje-form" aria-label="Registrar desperdicio" onSubmit={enviar}>
      <div className="eje-campos">
        <Campo label="Cantidad (kg)"><input className="pid-input" inputMode="decimal" value={cantidad} onChange={e => setCantidad(e.target.value)} /></Campo>
        <Campo label="Clasificación">
          <select className="pid-select" value={clasificacion} onChange={e => setClasificacion(e.target.value)}>
            {CLASIFICACIONES_MERMA.filter(([valor]) => !sobrante || valor !== "producto_no_conforme").map(([valor, label]) => <option key={valor} value={valor}>{label}</option>)}
          </select>
        </Campo>
        <Campo label="Observaciones"><input className="pid-input" value={observaciones} onChange={e => setObservaciones(e.target.value)} /></Campo>
      </div>
      {noConforme && num(hoja.totales.kg_no_conforme) > 0 && (
        <p className="reg-nota">Ya hay {fmt(hoja.totales.kg_no_conforme, 2)} kg marcados «Con defecto» en lo anotado. No los anotes otra vez aquí.</p>
      )}
      {/* Lo no conforme ya se contó al producirlo. */}
      <SePasaria hoja={hoja} sumar={!noConforme ? leerCantidad(cantidad) ?? 0 : 0} />
      {error && <p className="eje-error" role="alert">{error}</p>}
      <button type="submit" className="pid-btn blue" disabled={ocupado}>Guardar {DESPERDICIO}</button>
    </form>
  );
}

type Arreglo = "Rebobinado" | "Refilado" | "Otro";
/** Qué se hace con lo que no salió bien y los motivos más comunes. */
const ARREGLOS: Array<[Arreglo, texto: string, motivos: string[]]> = [
  ["Rebobinado", "Rebobinar", ["Está suelta", "Está mal enrollada"]],
  ["Refilado", "Refilar", ["Borde con defecto", "Ancho equivocado"]],
  ["Otro", "Otro", ["El material no era el correcto", "La medida no es la correcta"]],
];

/** «¿Salió bien?». Si no, se rebobina o se refila lo defectuoso y sigue su camino, o la etapa queda detenida. */
export function FormCalidad({ operacion: o, ocupado, onEnviar }: {
  operacion: OperacionDetalle;
  ocupado: boolean;
  onEnviar: (datos: RevisionCalidad) => void;
}) {
  const quedan = num(o.wip.por_entregar);
  const arreglos = ARREGLOS.filter(([area]) => area === "Otro" || (quedan > 0 && o.wip.puede_agregar?.includes(area)));
  const [bien, setBien] = useState<boolean | null>(null);
  const [elegido, setElegido] = useState<Arreglo | null>(null);
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const [cantidad, setCantidad] = useState(editable(o.wip.por_entregar ?? "0"));
  const [error, setError] = useState("");
  const bobinas = o.bobinas ?? [];
  const eleccion = useEleccion(bobinas, bobinas.length === 1);
  // Si solo queda «Otro», no hay nada que elegir.
  const arreglo = bien === false ? elegido ?? (arreglos.length === 1 ? "Otro" : null) : null;
  const proceso = arreglo && arreglo !== "Otro" ? arreglo : null;
  const kg = leerCantidad(cantidad);

  const elegir = (cambio: () => void) => { cambio(); setMotivo(""); setError(""); };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const falta = bien === null ? "Elige si salió bien."
      : bien ? ""
        : !arreglo ? "Elige qué hay que hacer."
          : proceso && bobinas.length > 0 && !eleccion.elegidas.length ? `Marca las que van a ${proceso}.`
            : proceso && !bobinas.length && (kg === null || kg > quedan) ? `Escribe cuántos kg van, hasta ${fmt(quedan, 2)}.`
              : !motivo ? "Elige o escribe el motivo." : "";
    setError(falta);
    if (falta) return;
    if (bien) return onEnviar({ resultado: "aprobado", observaciones: nota.trim() });
    if (!proceso) return onEnviar({ resultado: "rechazado", observaciones: motivo });
    onEnviar({
      resultado: "aprobado", observaciones: motivo, proceso: proceso === "Refilado" ? "refilado" : "rebobinado",
      ...(bobinas.length ? { bobinas: eleccion.elegidas.map(b => b.id) } : { kg: kg!.toFixed(2) }),
    });
  };
  const opcion = (texto: string, sel: boolean, onClick: () => void) => (
    <button key={texto} type="button" className={`reg-opcion${sel ? " sel" : ""}`} aria-pressed={sel} onClick={onClick}>{texto}</button>
  );
  const resto = eleccion.resto.length > 0 && eleccion.elegidas.length > 0;

  return (
    <form className="mat-form" aria-label="Calidad final" onSubmit={enviar}>
      <h3>¿Salió bien?</h3>
      <div className="eje-opciones" role="group" aria-label="¿Salió bien?">
        {opcion("Sí", bien === true, () => elegir(() => { setBien(true); setElegido(null); }))}
        {opcion("No", bien === false, () => elegir(() => setBien(false)))}
      </div>
      {bien && <Campo label="Nota (opcional)"><input className="pid-input" value={nota} onChange={e => setNota(e.target.value)} /></Campo>}
      {bien === false && arreglos.length > 1 && (
        <>
          <h3>¿Qué hay que hacer?</h3>
          <div className="eje-opciones" role="group" aria-label="¿Qué hay que hacer?">
            {arreglos.map(([area, texto]) => opcion(texto, elegido === area, () => elegir(() => setElegido(area))))}
          </div>
        </>
      )}
      {bien === false && o.wip.es_proceso && <p className="reg-nota">Lo que queda en {o.etapa} ya va a {o.wip.destino}, como pide la orden de trabajo.</p>}
      {proceso && (bobinas.length > 0
        ? <ElegirBobinas eleccion={eleccion} pregunta={`¿Cuáles van a ${proceso}?`} origen={o.etapa} />
        : <Campo label={`Kg que van a ${proceso}`}><input className="pid-input" inputMode="decimal" value={cantidad} onChange={e => setCantidad(e.target.value)} /></Campo>)}
      {arreglo && <ElegirMotivo key={arreglo} pregunta="¿Por qué?" opciones={ARREGLOS.find(([area]) => area === arreglo)![2]} onElegir={setMotivo} />}
      {proceso && <p className="reg-nota">Al guardar salen hacia {proceso} y después siguen su camino.{resto && ` Las demás van directo a ${o.wip.destino}.`}</p>}
      {arreglo === "Otro" && <p className="reg-nota">Nada pasa a {o.wip.destino} hasta que {o.etapa} lo corrija o lo anote como {DESPERDICIO}.</p>}
      {error && <p className="eje-error" role="alert">{error}</p>}
      <button type="submit" className="pid-btn blue" disabled={ocupado}>{proceso ? `Mandar a ${proceso}` : "Guardar revisión"}</button>
    </form>
  );
}

export function FormReabrir({ etapa, ocupado, onEnviar }: { etapa: string; ocupado: boolean; onEnviar: (motivo: string) => void }) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!motivo.trim()) return setError("Escribe qué se debe corregir.");
    setError("");
    onEnviar(motivo.trim());
  };

  return (
    <form className="mat-form" aria-label="Volver a producir" onSubmit={enviar}>
      <Campo label="¿Qué se debe corregir?"><input className="pid-input" maxLength={1000} value={motivo} onChange={e => setMotivo(e.target.value)} /></Campo>
      <p>Lo que ya se anotó se conserva. Al terminar necesita otra revisión de Calidad.</p>
      {error && <p className="eje-error" role="alert">{error}</p>}
      <button type="submit" className="pid-btn blue" disabled={ocupado}>Volver a producir {etapa}</button>
    </form>
  );
}
