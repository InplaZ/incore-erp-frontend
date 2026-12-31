import { describe, expect, it } from "vitest";
import { cantidadConUnidad, kilosDeLinea, opcionesPedido, redondearUnidades, unidadDelPedido, unidadesASalir, ventaPorSegunUnidad } from "./peso";

describe("kilos y unidades de una línea", () => {
  it("por kg cobra los kilos pedidos; por unidades, el peso calculado", () => {
    expect(kilosDeLinea({ unidad_comercial: "kg", cantidad: "500", peso_kg: "12.42" })).toBe(500);
    expect(kilosDeLinea({ unidad_comercial: "unidad", cantidad: "500", peso_kg: "12.42" })).toBe(12.42);
    expect(kilosDeLinea({ unidad_comercial: "unidad", cantidad: "500", peso_kg: null })).toBe(0);
  });

  it("calcula las unidades que salen, o nada si faltan medidas", () => {
    expect(unidadesASalir(500, "0.02484")).toBe(20129);
    expect(unidadesASalir(500, null)).toBeNull();
  });

  it("redondea las unidades hacia abajo, a tres cifras", () => {
    expect([172058, 8547, 999, 40, 1000].map(redondearUnidades)).toEqual([172000, 8540, 999, 40, 1000]);
  });

  it("la modalidad de venta sigue a la unidad", () => {
    expect(ventaPorSegunUnidad("kg", "bolsa")).toBe("kilo");
    expect(ventaPorSegunUnidad("unidad", "bolsa")).toBe("bolsa");
    expect(ventaPorSegunUnidad("bobina", "bobina")).toBe("bobina");
  });

  it("ofrece bolsas o rollos y kilos, y conserva una unidad antigua ya guardada", () => {
    expect(opcionesPedido("bolsa")).toEqual([["unidad", "Bolsas"], ["kg", "Kilos"]]);
    expect(opcionesPedido("bobina", "bobina")).toEqual([["bobina", "Rollos"], ["kg", "Kilos"]]);
    expect(opcionesPedido("bolsa", "fajo")).toContainEqual(["fajo", "Fajos"]);
  });

  it("un producto del catálogo entra con una unidad que se puede elegir", () => {
    expect(unidadDelPedido("rollos", "bobina")).toBe("bobina");
    expect(unidadDelPedido("unidad", "bolsa")).toBe("unidad");
    expect(unidadDelPedido("kg", "bobina")).toBe("kg");
  });

  it("escribe la cantidad con su unidad", () => {
    expect(cantidadConUnidad("500.00", "kg")).toBe("500 kg");
    expect(cantidadConUnidad("1.00", "unidad")).toBe("1 unidad");
    expect(cantidadConUnidad("500", "unidad")).toBe("500 unidades");
  });
});
