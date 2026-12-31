import { describe, expect, it, vi } from "vitest";
import { lineaConCambios, type LineaGuardada } from "./borradorOferta";
import type { CostosLinea } from "./precioCotizador";

vi.mock("@/features/cotizador/cotizador.hooks", () => ({}));

const guardada: LineaGuardada = {
  cantidad: "5000.00", unidad_comercial: "unidad", precio_lista: "48.981000", descuento_porcentaje: "0.00000000",
  peso_kg: "124.200", peso_unitario_kg: "0.024840", con_factura: true, margen: 1, mano_obra_kg: "6.1500", costos_indirectos_kg: "1.3900",
};
const calcular = ({ cotizador_margen_id, cotizador_factura }: CostosLinea) => cotizador_margen_id
  ? { precio: cotizador_factura ? "48.981000" : "42.225000", motivo: "" as const } : { precio: null, motivo: "margen" as const };

describe("lineaConCambios", () => {
  it("sin cambios muestra lo guardado, con su margen", () => {
    const linea = lineaConCambios(guardada, {}, calcular);
    expect(linea.cambiada).toBe(false);
    expect(linea.pedido).toMatchObject({ cantidad: "5000", cotizador_margen_id: "1", cotizador_factura: true, precio_lista: "48.981000" });
    expect(linea.precioDeHoy).toBeNull();
    // Escribir el mismo número no cuenta como un cambio.
    expect(lineaConCambios(guardada, { cantidad: "5000", cotizador_mano_obra_kg: "6.15" }, calcular).cambiada).toBe(false);
  });

  it("cambiar la cantidad recalcula el peso y conserva el precio", () => {
    const subio = () => ({ precio: "60.000000", motivo: "" as const });
    const linea = lineaConCambios(guardada, { cantidad: "6000" }, subio);
    expect(linea.cambiada).toBe(true);
    expect(linea.peso_kg).toBe("149.04");
    expect(linea.precioDeHoy).toBe(60);
    expect(linea.datos).toEqual({ cantidad: "6000", unidad_comercial: "unidad", descuento_porcentaje: "0.00000000" });
    expect(lineaConCambios(guardada, { cantidad: "200", unidad_comercial: "kg" }, calcular).peso_kg).toBe("200");
  });

  it("quitar la factura calcula el precio y lo envía con sus costos", () => {
    const linea = lineaConCambios(guardada, { cotizador_factura: false }, calcular);
    expect(linea.datos).toMatchObject({ precio_lista: "42.225000", con_factura: false, margen: 1, mano_obra_kg: "6.1500" });
  });

  it("una oferta anterior conserva su precio hasta que se elige el margen", () => {
    const anterior = { ...guardada, margen: null, con_factura: null };
    expect(lineaConCambios(anterior, { cantidad: "6000" }, calcular).pedido.precio_lista).toBe("48.981000");
    expect(lineaConCambios(anterior, { cotizador_factura: true }, calcular).pedido.precio_lista).toBe("");
    expect(lineaConCambios(anterior, { cotizador_factura: true, cotizador_margen_id: "1" }, calcular).pedido.precio_lista).toBe("48.981000");
  });
});
