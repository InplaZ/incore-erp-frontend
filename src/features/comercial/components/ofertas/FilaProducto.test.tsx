import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CamposPedido, { precioDelPedido } from "./CamposPedido";
import FilaProducto from "./FilaProducto";

vi.mock("@/features/cotizador/cotizador.hooks", () => ({}));

describe("FilaProducto", () => {
  it("muestra el número si nadie dice que está completo", () => {
    render(<FilaProducto posicion={3} nombre="BLS" codigo="B-1" detalles={<p>Peso</p>}><p>500</p></FilaProducto>);
    expect(screen.getByText("3")).toBeTruthy();
    fireEvent.click(screen.getByText("Detalles"));
    expect(screen.getByText("Peso").parentElement!.className).not.toContain("hidden");
  });
  it("conserva el número cuando el producto está completo", () => {
    render(<FilaProducto posicion={2} nombre="BLS" codigo="B-1" completo detalles={null}><p>500</p></FilaProducto>);
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByLabelText("Completo")).toBeTruthy();
  });
});

const cotizador = { margenes: [{ id: 1, nombre: "Minorista", porcentaje: "40", activo: true, orden: 1, created_at: "", updated_at: "" }], manoObra: "6.15", costosIndirectos: "1.39" };
const pedido = { cantidad: "5", unidad_comercial: "kg", precio_lista: "", descuento_porcentaje: "0" };

describe("CamposPedido", () => {
  it("conserva la unidad antigua como opción aunque se elija otra", () => {
    const onCambio = vi.fn();
    render(<CamposPedido tipo="bolsa" unidadGuardada="fajo" valor={pedido} calculado={{ precio: null, motivo: "margen" }} cotizador={cotizador} onCambio={onCambio} />);
    fireEvent.change(screen.getByLabelText("El cliente pide en"), { target: { value: "fajo" } });
    expect(onCambio).toHaveBeenCalledWith({ unidad_comercial: "fajo" });
  });
  it("no deja escribir el precio: lo muestra calculado con el margen", () => {
    render(<CamposPedido tipo="bolsa" valor={{ ...pedido, cotizador_margen_id: "1" }} calculado={{ precio: "46.40", motivo: "" }} cotizador={cotizador} onCambio={() => {}} />);
    expect(screen.queryByRole("spinbutton", { name: /precio/i })).toBeNull();
    expect(screen.getByText("Bs 46,40")).toBeTruthy();
    expect(screen.getByText("Bs 232,00")).toBeTruthy();
  });
});

describe("precioDelPedido", () => {
  it("mantiene el precio guardado hasta que se elige un margen", () => {
    expect(precioDelPedido({ ...pedido, precio_lista: "40.58" }, { precio: null, motivo: "margen" })).toBe("40.58");
    expect(precioDelPedido({ ...pedido, precio_lista: "40.58", cotizador_margen_id: "1" }, { precio: "46.40", motivo: "" })).toBe("46.40");
    expect(precioDelPedido({ ...pedido, precio_lista: "40.58", cotizador_margen_id: "1" }, { precio: null, motivo: "tarifa" })).toBe("");
  });
});
