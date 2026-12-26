import { useEffect, useState } from "react";
import { api } from "@/api/api.config";
import { esPorKg, nombreUnidades, numero, unidadesASalir } from "../../utils/peso";

export interface PesosProductoResponse {
  peso_unitario_kg: string | null;
  peso_total_kg: string | null;
}

function ResumenPeso({ pesos, calculando, unidad, tipo }: {
  pesos: PesosProductoResponse | null;
  calculando: boolean;
  unidad: string;
  tipo: "bolsa" | "bobina";
}) {
  const porKg = esPorKg(unidad);
  const salen = unidadesASalir(pesos?.peso_total_kg, pesos?.peso_unitario_kg);
  const espera = calculando ? "Calculando…" : pesos ? "Faltan material o medidas" : "—";
  const dato = (etiqueta: string, valor: string | null) => (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs text-slate-500">{etiqueta}</dt>
      <dd className={valor ? "text-sm font-semibold text-slate-900" : "text-sm text-slate-500"}>{valor ?? espera}</dd>
    </div>
  );
  return (
    <dl className="mt-2 grid max-w-md grid-cols-2 gap-2 lg:col-span-2 lg:col-start-2" aria-live="polite">
      {dato(tipo === "bobina" ? "Peso por rollo" : "Peso por bolsa", pesos?.peso_unitario_kg ? `${numero(pesos.peso_unitario_kg, 6)} kg` : null)}
      {porKg
        ? dato("Unidades a salir", salen === null ? null : `≈ ${numero(salen, 0)} ${nombreUnidades(tipo)}`)
        : dato("Peso total", pesos?.peso_total_kg ? `${numero(pesos.peso_total_kg)} kg` : null)}
    </dl>
  );
}

export function PesoProductoCatalogo({
  productoVersionId,
  tipoProducto,
  cantidad,
  unidad,
  lineaKey,
  onPesosChange,
}: {
  productoVersionId: number;
  tipoProducto: "bolsa" | "bobina";
  cantidad: string;
  unidad: string;
  lineaKey: string;
  onPesosChange: (lineaKey: string, pesos: PesosProductoResponse | null) => void;
}) {
  const [pesos, setPesos] = useState<PesosProductoResponse | null>(null);
  const [calculando, setCalculando] = useState(false);
  const cantidadNumerica = Number(cantidad);

  useEffect(() => {
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      if (!cantidad.trim() || !Number.isFinite(cantidadNumerica) || cantidadNumerica <= 0) {
        setPesos(null);
        onPesosChange(lineaKey, null);
        setCalculando(false);
        return;
      }
      setCalculando(true);
      try {
        const resultado = await api.post<PesosProductoResponse>(
          "/comercial/cotizaciones/calcular-peso/",
          { producto_version_id: productoVersionId, cantidad, unidad_comercial: unidad },
        );
        if (vigente) {
          setPesos(resultado);
          onPesosChange(lineaKey, resultado);
        }
      } catch (error) {
        if (vigente) {
          console.error("No se pudo calcular el peso del producto", error);
          setPesos(null);
          onPesosChange(lineaKey, null);
        }
      } finally {
        if (vigente) setCalculando(false);
      }
    }, 250);

    return () => {
      vigente = false;
      window.clearTimeout(temporizador);
    };
  }, [productoVersionId, cantidad, unidad, cantidadNumerica, lineaKey, onPesosChange]);

  return <ResumenPeso pesos={pesos} calculando={calculando} unidad={unidad} tipo={tipoProducto} />;
}

export function PesoProductoNuevo({
  tipoProducto,
  cantidad,
  unidad,
  especificacion,
  especificacionBolsa,
  especificacionBobina,
  lineaKey,
  onPesosChange,
}: {
  tipoProducto: "bolsa" | "bobina";
  cantidad: string;
  unidad: string;
  especificacion: Record<string, unknown>;
  especificacionBolsa?: Record<string, unknown>;
  especificacionBobina?: Record<string, unknown>;
  lineaKey: string;
  onPesosChange: (lineaKey: string, pesos: PesosProductoResponse | null) => void;
}) {
  const [pesos, setPesos] = useState<PesosProductoResponse | null>(null);
  const [calculando, setCalculando] = useState(false);
  const especificacionPayload = {
    tipo_producto: tipoProducto,
    especificacion,
    especificacion_bolsa: especificacionBolsa,
    especificacion_bobina: especificacionBobina,
  };

  useEffect(() => {
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      const cantidadNumerica = Number(cantidad);
      if (!cantidad.trim() || !Number.isFinite(cantidadNumerica) || cantidadNumerica <= 0) {
        setPesos(null);
        onPesosChange(lineaKey, null);
        setCalculando(false);
        return;
      }
      setCalculando(true);
      try {
        const resultado = await api.post<PesosProductoResponse>(
          "/comercial/cotizaciones/calcular-peso/",
          { cantidad, unidad_comercial: unidad, datos_especificacion: especificacionPayload },
        );
        if (vigente) {
          setPesos(resultado);
          onPesosChange(lineaKey, resultado);
        }
      } catch (error) {
        if (vigente) {
          console.error("No se pudo calcular el peso de la especificación nueva", error);
          setPesos(null);
          onPesosChange(lineaKey, null);
        }
      } finally {
        if (vigente) setCalculando(false);
      }
    }, 250);
    return () => {
      vigente = false;
      window.clearTimeout(temporizador);
    };
  }, [cantidad, unidad, tipoProducto, especificacion, especificacionBolsa, especificacionBobina, lineaKey, onPesosChange]);

  return <ResumenPeso pesos={pesos} calculando={calculando} unidad={unidad} tipo={tipoProducto} />;
}
