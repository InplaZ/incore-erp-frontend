import { describe, expect, it } from "vitest";

import type { DesglosePrecio } from "@/features/comercial/utils/precioCotizador";

import {
  armarOferta, calcularTotal, coloresDe, DATOS_VACIOS, descuentoMalEscrito, especificar, filaMaterial, leerCantidad, leerNumero, margenInicial, medir,
  type DatosCotizar,
} from "./cotizar.model";
import type { MargenComercial, MaterialCotizador } from "./cotizador.types";

const material = (id: number, nombre: string, tipo_material: MaterialCotizador["tipo_material"]) =>
  ({ id, nombre, tipo_material, categoria: "COLOR", activo: true, costo_por_kg: "26" }) as MaterialCotizador;
const MATERIALES = [material(1, "Blanco", "PEBD"), material(2, "Negro", "PEBD"), material(3, "Alta", "PEAD"), material(4, "Negro alta", "PEAD")];
const bolsa = (cambios: Partial<DatosCotizar> = {}): DatosCotizar => ({ ...DATOS_VACIOS, ancho: "38", largo: "44", micraje: "30", cantidad: "20.000", ...cambios });
const faltas = (datos: DatosCotizar) => medir(datos, MATERIALES[0]).falta.map((f) => f.campo);

describe("números escritos a mano", () => {
  it("acepta coma y punto, y rechaza negativos y texto", () => {
    expect(["38,5", "38.5", "-3", "abc", ""].map((t) => leerNumero(t))).toEqual([38.5, 38.5, 0, 0, 0]);
  });
  it("en cantidades el punto de miles son miles", () => {
    expect(["20.000", "1.250,5", "20000", "2,5"].map((t) => leerCantidad(t))).toEqual([20000, 1250.5, 20000, 2.5]);
  });
});

describe("material y margen", () => {
  it("usa el precio propio del color y, si no tiene, el general del material", () => {
    expect(filaMaterial(MATERIALES, "PEAD", "Negro")?.id).toBe(4);
    expect(filaMaterial(MATERIALES, "PEAD", "Blanco")?.id).toBe(3);
    expect(coloresDe(MATERIALES, "PEAD")).toEqual(["Blanco", "Negro"]);
  });
  it("la oferta conserva el color pedido cuando el precio es el general", () => {
    const datos = bolsa({ material: "PEAD" });
    expect(especificar(datos, medir(datos, MATERIALES[2]), MATERIALES[2]).especificacion.otras_caracteristicas).toBe("Color: Blanco");
  });
  it("sale elegido Cliente final", () => {
    const margenes = [["Mayorista", "15"], ["Cliente final", "25"], ["Especial", "40"]].map(([nombre, porcentaje]) => ({ nombre, porcentaje }) as MargenComercial);
    expect(margenInicial(margenes)?.nombre).toBe("Cliente final");
  });
});

describe("medidas", () => {
  it("dice qué falta y no acepta media bolsa", () => {
    expect(faltas(DATOS_VACIOS)).toEqual(["ancho", "largo", "micraje", "cantidad"]);
    expect(faltas(bolsa())).toEqual([]);
    expect(faltas(bolsa({ cantidad: "2,5" }))).toEqual(["cantidad"]);
    expect(faltas(bolsa({ cantidad: "2,5", porKilos: true }))).toEqual([]);
  });
  it("con fuelle calcula la bolsa cerrada y avisa si no cabe", () => {
    expect(medir(bolsa({ fuelle: true, fuelleLado: "6", fuelleFondo: "4" }), MATERIALES[0])).toMatchObject({ anchoCerrado: 26, largoCerrado: 40, fuelleGrande: false });
    expect(medir(bolsa({ fuelle: true, fuelleLado: "30" }), MATERIALES[0]).fuelleGrande).toBe(true);
    expect(faltas(bolsa({ fuelle: true }))).toEqual(["fuelle"]);
  });
  it("BOPP se cotiza en kilos y «5 o más» pide el número", () => {
    expect(faltas(bolsa({ material: "BOPP" }))).toEqual(["cantidad"]);
    expect(faltas(bolsa({ caras: 1, coloresA: 5, exactoA: "" }))).toEqual(["coloresA"]);
  });
});

describe("impresión por caras", () => {
  const impresa = (cambios: Partial<DatosCotizar>) => {
    const datos = bolsa(cambios);
    return especificar(datos, medir(datos, MATERIALES[0]), MATERIALES[0]).especificacion;
  };
  it("cada cara lleva sus colores", () => {
    expect(impresa({ caras: 2, coloresA: 2, coloresB: 3 })).toMatchObject({ impresion: true, cara_impresion: "dos_caras", colores_cara_a: 2, colores_cara_b: 3 });
  });
  it("pide los colores de cada cara elegida", () => {
    expect(faltas(bolsa({ caras: 1 }))).toEqual(["coloresA"]);
    expect(faltas(bolsa({ caras: 2, coloresA: 2 }))).toEqual(["coloresB"]);
  });
  it("al volver a una cara o a sin impresión, lo elegido antes no cuenta", () => {
    expect(impresa({ caras: 1, coloresA: 2, coloresB: 3 })).toMatchObject({ cara_impresion: "una_cara", colores_cara_b: null });
    expect(impresa({ caras: 0, coloresA: 2, coloresB: 3 })).toMatchObject({ impresion: false, cara_impresion: "", colores_cara_a: null, colores_cara_b: null });
  });
});

describe("total", () => {
  const desglose = { costoBase: 36.18, precio: 45.225, factura: null } as unknown as DesglosePrecio;
  const total = (en: "porcentaje" | "monto", valor: string) => calcularTotal(184.59, 0.0092295, desglose, 1.16, { en, valor });
  it("sin descuento es kilos por precio", () => {
    expect(total("monto", "")).toMatchObject({ total: 8348.08, descuento: { monto: 0 }, bajoElCosto: false });
  });
  it("un descuento en Bs sale exacto", () => {
    expect(total("monto", "100")).toMatchObject({ total: 8248.08, descuento: { monto: 100 } });
  });
  it("avisa si queda bajo el costo, sin impedirlo", () => {
    expect(total("porcentaje", "60")).toMatchObject({ total: 3339.23, bajoElCosto: true, descuentoExcesivo: false });
  });
  it("un descuento igual o mayor que el total no se aplica", () => {
    expect(total("porcentaje", "100")).toMatchObject({ total: 8348.08, descuentoExcesivo: true });
    expect(total("monto", "9.000")).toMatchObject({ total: 8348.08, descuentoExcesivo: true });
  });
});

it("reconoce un descuento mal escrito", () => {
  const mal = (valor: string) => descuentoMalEscrito({ en: "monto", valor });
  expect(["", "0", "0,", "7,5", "1.250,50"].map(mal)).toEqual([false, false, false, false, false]);
  expect(["sadsadasd", "-5", "1,2,3"].map(mal)).toEqual([true, true, true]);
});

describe("armarOferta", () => {
  const armar = (datos: DatosCotizar) => {
    const medidas = medir(datos, MATERIALES[0]);
    return armarOferta({
      datos, medidas, producto: especificar(datos, medidas, MATERIALES[0]), categoriaId: 9, precioLista: "45.225000", descuentoPorcentaje: "1.19788066",
      clienteId: 3, contactoId: null, ahora: new Date("2026-12-31T12:00:00Z"),
    });
  };
  it("pasa medidas, precio y descuento", () => {
    const oferta = armar(bolsa({ caras: 1, coloresA: 2 }));
    expect(oferta.solicitud).toMatchObject({ cuenta_comercial: 3, cantidad_unidades: "20000", cantidad_kg: "0" });
    expect(oferta.detalles?.[0]).toMatchObject({
      cantidad: "20000", unidad_comercial: "unidad", precio_lista: "45.225000", descuento_porcentaje: "1.19788066",
      especificacion: { categoria_producto: 9, material_cotizador: 1, colores_cara_a: 2, impresion: true },
      especificacion_bolsa: { ancho_desdoblado: 38, largo_desdoblado: 44 },
    });
  });
  it("en kilos manda los kilos", () => {
    expect(armar(bolsa({ porKilos: true, cantidad: "150,5" })).detalles?.[0]).toMatchObject({ cantidad: "150.5", unidad_comercial: "kg", peso_kg: "150.5" });
  });
});
