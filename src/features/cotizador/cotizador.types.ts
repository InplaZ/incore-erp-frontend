
// ============================================================
// TIPOS GENERALES
// ============================================================

export type TipoMaterialCotizador = "PEBD" | "PEAD" | "PP" | "BOPP" | "OTRO";
export type CategoriaMaterialCotizador = "COLOR" | "ESPECIAL";

export interface MaterialCotizador {
  id: number;
  nombre: string;
  costo_por_kg: string;
  tipo_material: TipoMaterialCotizador | "";
  categoria: CategoriaMaterialCotizador | "";
  activo: boolean;
  orden: number;
  created_at: string;
  updated_at: string;
}

export interface TarifaImpresion {
  id: number;
  nombre: string;
  categoria_colores: "1" | "2" | "3" | "4" | "FULL" | null;
  importe: string;
  costo_por_kg: string;
  activo: boolean;
  orden: number;
  created_at: string;
  updated_at: string;
}

export interface ParametroCotizador {
  id: number;
  codigo: string;
  nombre: string;
  valor: string;
  unidad: string;
  editable_en_calculo: boolean;
  activo: boolean;
  updated_at: string;
}

export interface MargenComercial {
  id: number;
  nombre: string;
  porcentaje: string;
  activo: boolean;
  orden: number;
  created_at: string;
  updated_at: string;
}

// ============================================================
// SOLICITUD DE CÁLCULO
// ============================================================


export interface CalcularCotizacionRequest {
  material_id: number;
  tarifa_impresion_id?: number;
  tarifas_por_cara?: boolean;
  impresion?: boolean;
  cara_impresion?: "una_cara" | "dos_caras";
  colores_cara_a?: number;
  colores_cara_b?: number;
  margen_comercial_id: number;
  cantidad_kg: number;
  cliente_nombre?: string;
  mano_obra_kg?: number;
  costos_indirectos_kg?: number;
  factura?: boolean;
}

// ============================================================
// RESPUESTA DE CÁLCULO
// ============================================================


export interface CalculoCotizador {
  id: number;
  material: number;
  tarifa_impresion: number;
  margen_comercial: number;
  usuario: number;
  cliente_nombre: string;
  cantidad_kg: string;
  material_nombre: string;
  material_costo_kg: string;
  impresion_nombre: string;
  impresion_costo_kg: string;
  margen_nombre: string;
  margen_porcentaje: string;
  mano_obra_kg: string;
  costos_indirectos_kg: string;
  factura: boolean;
  factor_factura: string;
  costo_base_kg: string;
  precio_venta_kg: string;
  precio_total: string;
  created_at: string;
}

// ============================================================
// HISTORIAL DE PRECIOS
// ============================================================

export type TipoPrecio = "material" | "impresion" | "parametro";

export interface CambioPrecio {
  id: number;
  tipo: TipoPrecio;
  objeto_id: number;
  nombre: string;
  /** null si el precio se creó con ese valor. */
  valor_anterior: string | null;
  valor_nuevo: string;
  alcance: "todas" | "una";
  usuario_nombre: string;
  created_at: string;
}

export interface HistorialPrecios {
  /** Todos los registrados; `cambios` trae los más recientes. */
  total: number;
  cambios: CambioPrecio[];
}

export interface PreciosPorMes {
  /** «2026-12», del más antiguo al actual. */
  meses: string[];
  filas: Array<{
    tipo: TipoPrecio;
    objeto_id: number;
    nombre: string;
    /** Valor con el que cerró cada mes; null si todavía no se registraba. */
    cierres: Array<string | number | null>;
    /** De los dos últimos meses; null si falta alguno. */
    promedio: string | number | null;
  }>;
}
