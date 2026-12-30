
import { Fragment } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Settings2,
  Wrench,
  X,
} from "lucide-react";

import Seccion from "@/components/ui/Seccion";
import type { EvaluarViabilidadResponse, MotivoNoViable, ResultadoMaquinaViabilidad } from "@/features/viabilidad/viabilidad.types";

import { maquinaMasCercana, resumirProceso, type EstadoMaquina } from "./viabilidadPrevia.model";

interface ViabilidadPreviaPanelProps {
  resultado: EvaluarViabilidadResponse | null;
  cargando: boolean;
  error: string | null;
}

const nombresProceso: Record<string, string> = {
  extrusion: "Extrusión",
  flexografia: "Flexografía",
  confeccion: "Confección",
};

const iconosMaquina: Record<EstadoMaquina, React.ReactNode> = {
  apta: <Check className="h-3.5 w-3.5 text-emerald-600" aria-label="Puede" />,
  candidata: <Clock3 className="h-3.5 w-3.5 text-amber-600" aria-label="En evaluación" />,
  descartada: <X className="h-3.5 w-3.5 text-red-600" aria-label="Descartada" />,
  detenida: <Wrench className="h-3.5 w-3.5 text-slate-500" aria-label="No operativa" />,
};

function nombreProceso(proceso: string) {
  return nombresProceso[proceso.toLowerCase()] ?? proceso;
}

/** Las máquinas de un área, juntando las que se descartan por lo mismo. */
function agrupadasPorMotivo(maquinas: ResultadoMaquinaViabilidad[]) {
  const grupos = new Map<string, string[]>();
  for (const { nombre, nota } of resumirProceso({ viable: false, resultados_evaluacion: maquinas }).maquinas) {
    grupos.set(nota, [...(grupos.get(nota) ?? []), nombre]);
  }
  return [...grupos].map(([nota, nombres]) => ({ nota, nombres: nombres.join(", ") }));
}

/** Por qué un producto salió no viable: qué dato falla en cada área y hasta dónde llega la máquina más cercana. */
export function MotivosNoViable({ motivos }: { motivos: MotivoNoViable[] }) {
  return (
    <div className="@container text-sm text-foreground">
      <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />Ninguna máquina puede hacerlo</p>
      <ul className="mt-1 divide-y divide-border">
        {motivos.map(({ proceso, maquinas }) => {
          const cercana = maquinaMasCercana(maquinas);
          return (
            <li key={proceso} className="grid gap-x-4 gap-y-1 py-1.5 @md:grid-cols-[6rem_minmax(0,1fr)]">
              <b className="font-semibold">{nombreProceso(proceso)}</b>
              {cercana ? (
                <div className="space-y-1">
                  {cercana.fallas.map(({ pide, admite }, i) => (
                    <p key={pide} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="rounded bg-red-100 px-2 py-0.5 font-medium text-red-800 dark:bg-red-400/15 dark:text-red-300">{pide}</span>
                      <span>{i === 0 && <span className="text-muted-foreground">{cercana.nombre}, la más cercana: </span>}<b className="font-semibold">{admite}</b></span>
                    </p>
                  ))}
                </div>
              ) : <p>{maquinas.length === 0 ? "Ninguna máquina registrada trabaja este material." : "Las máquinas que podrían hacerlo no están operativas."}</p>}
            </li>
          );
        })}
      </ul>
      {motivos.some(({ maquinas }) => maquinas.length > 1) && (
        <details>
          <summary className="w-fit cursor-pointer py-1 font-medium text-primary">Ver todas las máquinas</summary>
          {motivos.map(({ proceso, maquinas }) => maquinas.length > 0 && (
            <div key={proceso} className="mt-1">
              <p className="text-xs font-semibold text-muted-foreground">{nombreProceso(proceso)}</p>
              <dl className="grid gap-x-4 @md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                {agrupadasPorMotivo(maquinas).map(({ nota, nombres }) => <Fragment key={nota}><dt>{nombres}</dt><dd className="mb-1 text-muted-foreground">{nota}</dd></Fragment>)}
              </dl>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}

export default function ViabilidadPreviaPanel({
  resultado,
  cargando,
  error,
}: ViabilidadPreviaPanelProps) {
  const estado = resultado?.estado_global ??
    (resultado?.viable_global ? "viable" : "no_viable");

  return (
    <section
      aria-live="polite"
    >
      <Seccion
        titulo="Viabilidad"
        icono={cargando ? (
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
          ) : !resultado && !error ? (
            <Settings2 className="h-5 w-5 text-muted-foreground" />
          ) : estado === "viable" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : estado === "no_viable" ? (
            <AlertTriangle className="h-5 w-5 text-red-600" />
          ) : (
            <Clock3 className="h-5 w-5 text-amber-600" />
          )}
        extra={!cargando && resultado && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  estado === "viable"
                    ? "bg-emerald-50 text-emerald-700"
                    : estado === "no_viable"
                      ? "bg-red-50 text-red-700"
                      : "bg-amber-50 text-amber-800"
                }`}
              >
                {estado === "viable"
                  ? "Compatible"
                  : estado === "no_viable"
                    ? "No viable"
                    : "Pendiente"}
              </span>
        )}
      >
          <p className="text-sm text-muted-foreground">
            {cargando
              ? "Evaluando las características actuales…"
              : error
                ? "No se pudo consultar la evaluación técnica."
                : !resultado
                  ? "Completa los datos para consultar las capacidades de fabricación."
                  : estado === "viable"
                    ? "Hay máquinas para cada área."
                    : estado === "no_viable"
                      ? "Ninguna máquina puede hacerlo en al menos un área."
                      : "Máquinas que pueden con lo ingresado hasta ahora."}
          </p>

          {error && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {error}
            </p>
          )}

          {resultado && (
            <div className="mt-2 space-y-2">
              {resultado.ruta.map((proceso) => {
                const detalle = resultado.resultados_por_proceso?.[proceso];
                const procesoEstado =
                  detalle?.estado ??
                  (resultado.procesos_no_viables.includes(proceso)
                    ? "no_viable"
                    : resultado.procesos_pendientes?.includes(proceso)
                      ? "pendiente"
                      : resultado.procesos_viables.includes(proceso)
                        ? "viable"
                        : "pendiente");

                const resumen = resumirProceso(detalle);

                const color =
                  resumen.aptas > 0
                    ? "text-emerald-700 bg-emerald-50"
                    : procesoEstado === "no_viable"
                      ? "text-red-700 bg-red-50"
                      : "text-amber-800 bg-amber-50";

                return (
                  <div
                    key={proceso}
                    className="rounded-lg border border-slate-300 px-3 py-2 dark:border-border"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {nombreProceso(proceso)}
                      </span>

                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}
                      >
                        {resumen.aptas > 0
                          ? "Compatible"
                          : procesoEstado === "no_viable"
                            ? "No viable"
                            : "Pendiente"}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-foreground">{resumen.titulo}</p>

                    {resumen.falta.length > 0 && (
                      <p className="mt-1 text-xs text-amber-800">
                        Falta: {resumen.falta.join(", ")}.
                      </p>
                    )}

                    {resumen.maquinas.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5 text-xs">
                        {resumen.maquinas.map((maquina) => (
                          <li key={maquina.nombre} className="flex gap-1.5">
                            <span className="mt-0.5 shrink-0">{iconosMaquina[maquina.estado]}</span>
                            <span className="min-w-0 text-muted-foreground">
                              <span className="font-medium text-foreground">{maquina.nombre}</span>
                              {maquina.nota && `: ${maquina.nota}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
      </Seccion>
    </section>
  );
}
