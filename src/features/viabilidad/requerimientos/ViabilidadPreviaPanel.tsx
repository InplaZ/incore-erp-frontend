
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
import type { EvaluarViabilidadResponse } from "@/features/viabilidad/viabilidad.types";

import { resumirProceso, type EstadoMaquina } from "./viabilidadPrevia.model";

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
