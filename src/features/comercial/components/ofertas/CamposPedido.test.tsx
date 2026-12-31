import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CamposPedido, { costosDelPedido } from "./CamposPedido";

const valor = { cantidad: "100", unidad_comercial: "kg", precio_lista: "48.98", descuento_porcentaje: "0" };
const mostrar = (facturaGuardada?: boolean | null) => render(<CamposPedido
  tipo="bolsa" valor={{ ...valor, cotizador_factura: facturaGuardada ?? false }} calculado={{ precio: null, motivo: "margen" }}
  cotizador={{ margenes: [], manoObra: "", costosIndirectos: "" }} facturaGuardada={facturaGuardada} onCambio={() => {}} />);

describe("factura de un producto guardado", () => {
  it("se guarda con un precio recién calculado y se conserva si no se toca el margen", () => {
    expect(costosDelPedido({ cotizador_margen_id: "1", cotizador_factura: true, cotizador_mano_obra_kg: "7" })).toEqual({ con_factura: true, margen: 1, mano_obra_kg: "7", costos_indirectos_kg: null });
    expect(costosDelPedido({ cotizador_margen_id: "1" })).toMatchObject({ con_factura: false });
    expect(costosDelPedido({ cotizador_factura: true })).toEqual({});
  });

  it("al editar aparece marcada si la llevaba", () => {
    mostrar(true);
    expect(screen.getByRole("checkbox", { name: /Incluir factura/ })).toBeChecked();
    expect(screen.queryByText(/no guardó si el precio llevaba factura/)).toBeNull();
  });

  it("en una oferta anterior pide confirmarla", () => {
    mostrar(null);
    expect(screen.getByText(/no guardó si el precio llevaba factura/)).toBeInTheDocument();
  });
});
