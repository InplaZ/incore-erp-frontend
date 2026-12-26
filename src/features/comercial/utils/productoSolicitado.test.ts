import { describe, expect, it } from "vitest";
import type { ProductoComercialCreate } from "@/features/productos/productos.types";
import { lineaProductoSolicitado } from "./productoSolicitado";

const base = { producto: { categoria: 4, nombre: "Bolsa" }, version: { material: "PEBD" } };
const crear = (extra: object) => ({ ...base, ...extra }) as unknown as ProductoComercialCreate;

describe("lineaProductoSolicitado", () => {
  it("arma la línea de una bolsa sin producto de catálogo", () => {
    const linea = lineaProductoSolicitado(crear({ especificacion_bolsa: { tipo_troquel: "plana" } }), { cantidad: "500", unidad_comercial: "unidad" });
    expect(linea).toMatchObject({ tipo_producto: "bolsa", cantidad: "500", venta_por: "bolsa", peso_kg: null, especificacion: { categoria_producto: 4, material: "PEBD" } });
    expect(linea).not.toHaveProperty("producto_version_id");
  });
  it("conserva el peso de la bobina y la venta por kilo", () => {
    expect(lineaProductoSolicitado(crear({ especificacion_bobina: { peso: 25 } }), { cantidad: "100", unidad_comercial: "kg" }))
      .toMatchObject({ tipo_producto: "bobina", venta_por: "kilo", peso_kg: "25" });
  });
  it("avisa con null si no es bolsa ni bobina", () => {
    expect(lineaProductoSolicitado(crear({}), { cantidad: "1", unidad_comercial: "kg" })).toBeNull();
  });
});
