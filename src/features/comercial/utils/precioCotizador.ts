import { useCallback } from "react";
import { useMargenesComerciales, useMaterialesCotizador, useParametrosCotizador, useTarifasImpresion } from "@/features/cotizador/cotizador.hooks";
import type { MargenComercial, MaterialCotizador, ParametroCotizador, TarifaImpresion } from "@/features/cotizador/cotizador.types";
import { resolverMaterialCotizador } from "@/features/productos/productos.model";

/** Lo que elige el vendedor para el precio de un producto. */
export interface CostosLinea {
  cotizador_margen_id?: string;
  cotizador_mano_obra_kg?: string;
  cotizador_costos_indirectos_kg?: string;
  cotizador_factura?: boolean;
}

interface Tablas {
  materiales: MaterialCotizador[];
  tarifas: TarifaImpresion[];
  margenes: MargenComercial[];
  parametros: ParametroCotizador[];
}

/** Lo que cuesta producir un kilo, antes del margen. */
export interface CostoPorKg {
  material: number;
  impresion: number;
  manoObra: number;
  indirectos: number;
  costoBase: number;
}

/** Los pasos del precio, en Bs por kg. */
export interface DesglosePrecio extends CostoPorKg {
  margen: { porcentaje: number; monto: number };
  /** Lo que suma la factura; null si no lleva. */
  factura: number | null;
  /** Lo que suma la factura según el Cotizador, en %; se conoce aunque no lleve. */
  porcentajeFactura: number;
  precio: number;
}

export interface PrecioCalculado {
  /** Bs por kg sin redondear a centavos, para que el importe salga igual que en el Cotizador; null si todavía no se puede calcular. */
  precio: string | null;
  desglose?: DesglosePrecio;
  /** Se conoce aunque todavía no se elija el margen. */
  costo?: CostoPorKg;
  /** Por qué no hay precio. */
  motivo: "" | "material" | "margen" | "tarifa";
}

export const MOTIVO_PRECIO: Record<PrecioCalculado["motivo"], string> = {
  "": "",
  material: "No hay un material de cotización único que coincida con el color y el polímero del producto.",
  margen: "Elige un margen para ver el precio.",
  tarifa: "Configura las tarifas de impresión por color para cada cara impresa.",
};

const valorParametro = (parametros: ParametroCotizador[], codigo: string) => parametros.find((item) => item.codigo === codigo)?.valor;

/**
 * Precio por kg con la fórmula del Cotizador. Las versiones históricas sin
 * relación explícita pueden resolver el material por color y polímero
 * únicamente si la coincidencia es exacta y no ambigua.
 */
export function calcularPrecioKg(especificacion: Record<string, unknown> | undefined, costos: CostosLinea, { materiales, tarifas, margenes, parametros }: Tablas): PrecioCalculado {
  const material = resolverMaterialCotizador(especificacion, materiales);
  if (!material) return { precio: null, motivo: "material" };
  const margen = margenes.find((item) => String(item.id) === String(costos.cotizador_margen_id));

  const tarifaPorColores = (colores: number): number | null => {
    if (!Number.isFinite(colores) || colores < 1) return null;
    const categoria = colores <= 2 ? "1" : colores === 3 ? "3" : colores === 4 ? "4" : "FULL";
    const tarifa = tarifas.find((item) => item.activo && item.categoria_colores === categoria);
    return tarifa ? Number(tarifa.costo_por_kg) : null;
  };
  const impresion = especificacion?.impresion === true;
  const dosCaras = String(especificacion?.cara_impresion ?? "una_cara") === "dos_caras";
  const tarifaA = impresion ? tarifaPorColores(Number(especificacion?.colores_cara_a ?? 0)) : 0;
  const tarifaB = impresion && dosCaras ? tarifaPorColores(Number(especificacion?.colores_cara_b ?? 0)) : 0;
  // No calcular un precio parcial si falta una tarifa configurada.
  if (tarifaA === null || tarifaB === null) return { precio: null, motivo: margen ? "tarifa" : "margen" };

  const manoObra = Number(costos.cotizador_mano_obra_kg || valorParametro(parametros, "mano_obra") || 0);
  const indirectos = Number(costos.cotizador_costos_indirectos_kg || valorParametro(parametros, "costos_indirectos") || 0);
  const costoMaterial = Number(material.costo_por_kg);
  const impresionKg = tarifaA + tarifaB;
  const costoBase = costoMaterial + impresionKg + manoObra + indirectos;
  const costo: CostoPorKg = { material: costoMaterial, impresion: impresionKg, manoObra, indirectos, costoBase };
  if (!margen) return { precio: null, motivo: "margen", costo };
  const porcentaje = Number(margen.porcentaje);
  const sinFactura = costoBase * (1 + porcentaje / 100);
  const factorFactura = Number(valorParametro(parametros, "factor_factura") ?? 1);
  const precioKg = costos.cotizador_factura ? sinFactura * factorFactura : sinFactura;
  const desglose: DesglosePrecio = {
    ...costo,
    margen: { porcentaje, monto: sinFactura - costoBase },
    factura: costos.cotizador_factura ? precioKg - sinFactura : null,
    porcentajeFactura: (factorFactura - 1) * 100,
    precio: precioKg,
  };
  // Siempre es Bs por kg: la unidad pedida solo cambia cuántos kilos son.
  return Number.isFinite(precioKg) && precioKg > 0 ? { precio: precioKg.toFixed(6), motivo: "", desglose, costo } : { precio: null, motivo: "material" };
}

const VACIO: never[] = [];

/** Tablas del Cotizador y el cálculo del precio, para la oferta nueva y la guardada. */
export function usePrecioCotizador() {
  const materialesQuery = useMaterialesCotizador(true);
  const { data: tarifas = VACIO as TarifaImpresion[] } = useTarifasImpresion();
  const { data: margenes = VACIO as MargenComercial[] } = useMargenesComerciales();
  const { data: parametros = VACIO as ParametroCotizador[] } = useParametrosCotizador();
  const materiales = materialesQuery.data ?? (VACIO as MaterialCotizador[]);
  const calcular = useCallback(
    (especificacion: Record<string, unknown> | undefined, costos: CostosLinea) => calcularPrecioKg(especificacion, costos, { materiales, tarifas, margenes, parametros }),
    [materiales, tarifas, margenes, parametros],
  );
  return {
    calcular, margenes, materiales, materialesQuery,
    /** Lo que suma la factura, en %. */
    porcentajeFactura: (Number(valorParametro(parametros, "factor_factura") ?? 1) - 1) * 100,
    manoObra: valorParametro(parametros, "mano_obra") ?? "",
    costosIndirectos: valorParametro(parametros, "costos_indirectos") ?? "",
  };
}
