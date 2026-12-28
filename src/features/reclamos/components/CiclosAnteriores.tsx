import type { Reclamo } from "../reclamos.types";
import DatosSolucion, { RespuestaDelCliente } from "./DatosSolucion";
import { ETIQUETA } from "./estilos";
import ResultadoInvestigacion from "./ResultadoInvestigacion";

/** Lo que se hizo antes de cada reapertura; solo lectura. */
export default function CiclosAnteriores({ reclamo }: { reclamo: Reclamo }) {
  const ciclos = Array.from({ length: reclamo.ciclo - 1 }, (_, indice) => reclamo.ciclo - 1 - indice);
  return ciclos.map((ciclo) => {
    const investigacion = reclamo.investigaciones.find((item) => item.ciclo === ciclo);
    const soluciones = reclamo.soluciones.filter((item) => item.ciclo === ciclo);
    return (
      <details key={ciclo} className="rounded-xl border border-border bg-card">
        <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-foreground">Ciclo {ciclo}{ciclo === 1 && " (primera atención)"}</summary>
        <div className="space-y-4 border-t border-border p-5">
          {investigacion?.estado === "concluida" && <div><h3 className={ETIQUETA}>Investigación de {investigacion.investigador_nombre}</h3><ResultadoInvestigacion investigacion={investigacion} /></div>}
          {soluciones.map((solucion) => (
            <div key={solucion.id} className="space-y-2">
              <h3 className={ETIQUETA}>Solución</h3>
              <DatosSolucion solucion={solucion} />
              {solucion.estado === "ejecutada" && <><h3 className={ETIQUETA}>Respuesta del cliente</h3><RespuestaDelCliente solucion={solucion} /></>}
            </div>
          ))}
        </div>
      </details>
    );
  });
}
