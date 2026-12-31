import { describe, expect, it, vi } from "vitest";
import { calcularPrecioKg } from "./precioCotizador";

vi.mock("@/features/cotizador/cotizador.hooks", () => ({}));

const tablas = {
  materiales: [{ id: 1, nombre: "Blanco", tipo_material: "PEBD", categoria: "COLOR", costo_por_kg: "25.60", activo: true }],
  tarifas: [{ categoria_colores: "1", costo_por_kg: "3", activo: true }, { categoria_colores: "4", costo_por_kg: "5", activo: true }],
  margenes: [{ id: 1, nombre: "Minorista", porcentaje: "40", activo: true }],
  parametros: [{ codigo: "mano_obra", valor: "6.15" }, { codigo: "costos_indirectos", valor: "1.39" }, { codigo: "factor_factura", valor: "1.16" }],
} as unknown as Parameters<typeof calcularPrecioKg>[2];
const blanco = { material_cotizador: 1, impresion: false };
const margen = { cotizador_margen_id: "1" };

describe("calcularPrecioKg", () => {
  it("(material + mano de obra + indirectos) × margen", () => {
    expect(calcularPrecioKg(blanco, margen, tablas).precio).toBe("46.396000");
  });
  it("coincide con el Cotizador oficial: rojo sin impresión, mayorista 15 %", () => {
    const rojo = { ...tablas, materiales: [{ ...tablas.materiales[0], costo_por_kg: "26.24" }], margenes: [{ ...tablas.margenes[0], porcentaje: "15" }] };
    const { precio, desglose } = calcularPrecioKg(blanco, margen, rojo);
    expect(desglose?.costoBase).toBeCloseTo(33.78, 6);
    expect(desglose?.margen.monto).toBeCloseTo(5.067, 6);
    expect(desglose?.factura).toBeNull();
    expect((149.04 * Number(precio)).toFixed(2)).toBe("5789.76");
  });
  it("suma la factura y los costos ajustados en la línea", () => {
    const conFactura = calcularPrecioKg(blanco, { ...margen, cotizador_factura: true }, tablas);
    expect(conFactura.precio).toBe("53.819360");
    expect(conFactura.desglose?.porcentajeFactura).toBeCloseTo(16, 6);
    expect(calcularPrecioKg(blanco, { ...margen, cotizador_mano_obra_kg: "7" }, tablas).precio).toBe("47.586000");
  });
  it("suma la tarifa de cada cara impresa", () => {
    expect(calcularPrecioKg({ ...blanco, impresion: true, colores_cara_a: 2 }, margen, tablas).precio).toBe("50.596000");
    expect(calcularPrecioKg({ ...blanco, impresion: true, cara_impresion: "dos_caras", colores_cara_a: 2, colores_cara_b: 4 }, margen, tablas).precio).toBe("57.596000");
  });
  it("sin margen ya se conoce el costo, pero no el precio", () => {
    const { precio, motivo, desglose, costo } = calcularPrecioKg(blanco, {}, tablas);
    expect([precio, motivo, desglose]).toEqual([null, "margen", undefined]);
    expect(costo?.costoBase).toBeCloseTo(33.14, 6);
  });
  it("dice por qué no hay precio y nunca da uno parcial", () => {
    expect(calcularPrecioKg({ color_bolsa: "Verde", material: "PEBD" }, margen, tablas)).toEqual({ precio: null, motivo: "material" });
    expect(calcularPrecioKg({ ...blanco, impresion: true, colores_cara_a: 3 }, {}, tablas)).toEqual({ precio: null, motivo: "margen" });
    expect(calcularPrecioKg({ ...blanco, impresion: true, colores_cara_a: 3 }, margen, tablas)).toEqual({ precio: null, motivo: "tarifa" });
  });
});
