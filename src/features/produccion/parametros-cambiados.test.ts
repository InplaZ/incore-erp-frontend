import { describe, expect, it } from "vitest";
import { extrusionConBobina, parametrosParaGuardar } from "./parametros-cambiados";

describe("parametrosParaGuardar", () => {
  it("no borra el arte y el rodillo que el formulario no cargó", () => {
    const vacio = { id: 0, arte_a: null, rodillo_cara_a: null, tratamiento: "corona" };
    expect(parametrosParaGuardar(
      { id: 9, arte_a: 5, rodillo_cara_a: 3, tratamiento: "corona" }, vacio, vacio,
    )).toEqual({});
  });

  it("envía lo que el jefe cambió, vació o completó", () => {
    expect(parametrosParaGuardar(
      { micraje: "50.00", material: "PEBD", medio: "x", tratado: "" },
      { micraje: "50.00", material: "PEBD", medio: "x", tratado: "NO" },
      { micraje: 60, material: "PEBD", medio: "", tratado: "NO" },
    )).toEqual({ micraje: 60, medio: "", tratado: "NO" });
  });

  it("no confunde el formato de un número con un cambio, pero sí un código", () => {
    expect(parametrosParaGuardar({ a: "50.00", b: "01" }, { a: "50.00", b: "01" }, { a: 50, b: "1" })).toEqual({ b: "1" });
  });
});

describe("extrusionConBobina", () => {
  const alAbrir = { ancho_desdoblado: null, ancho_extrusion: "40.00", fuelle_izquierdo: null, tipo_nucleo: "PVC", configuracion_pelicula: "tubular" };
  const valores = { ancho_bobina: "40.00", ancho_doblado_bobina: "", fuelle_izquierdo_bobina: "2", tipo_nucleo: "PVC", configuracion_pelicula: "tubular" };

  it("sin cambios deja Extrusión igual", () => {
    expect(extrusionConBobina(alAbrir, alAbrir, valores, valores)).toEqual(alAbrir);
  });

  it("lleva a la OT lo que se editó en Bobina", () => {
    const editados = { ...valores, ancho_bobina: "45", tipo_nucleo: "Cartón" };
    expect(extrusionConBobina(alAbrir, alAbrir, editados, valores)).toEqual({
      ...alAbrir, ancho_desdoblado: "45", ancho_extrusion: "45", tipo_nucleo: "Cartón",
    });
  });

  it("lleva también peso, diámetro y otras características", () => {
    const base = { ...alAbrir, peso_bobina: "20.00", diametro: null, otras_caracteristicas_bobina: "" };
    const antes = { ...valores, peso_bobina: "20.00", diametro: "", otras_caracteristicas_bobina: "" };
    const editados = { ...antes, peso_bobina: "", diametro: "30", otras_caracteristicas_bobina: "Sin empalmes" };
    expect(extrusionConBobina(base, base, editados, antes)).toEqual({
      ...base, peso_bobina: null, diametro: "30", otras_caracteristicas_bobina: "Sin empalmes",
    });
  });

  it("respeta lo escrito directamente en Extrusión", () => {
    const editados = { ...valores, ancho_bobina: "45" };
    expect(extrusionConBobina({ ...alAbrir, ancho_extrusion: 30 }, alAbrir, editados, valores).ancho_extrusion).toBe(30);
  });
});
