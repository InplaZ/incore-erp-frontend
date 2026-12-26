import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LineaCarrito, { type DatosLineaCarrito } from "./LineaCarrito";

const linea: DatosLineaCarrito = {
  nombre: "BLS PEBD", codigo: "B-1", tipo_producto: "bolsa", cantidad: "", unidad_comercial: "unidad",
  venta_por: "bolsa", precio_lista: "", descuento_porcentaje: "0",
};
const mostrar = (cambios: Partial<DatosLineaCarrito> = {}, extra = {}) => {
  const onCambio = vi.fn();
  render(<LineaCarrito posicion={1} linea={{ ...linea, ...cambios }} margenes={[{ id: 1, nombre: "Minorista", porcentaje: "40", activo: true }]}
    importe={0} aviso="Falta la tarifa" bloqueada={false} ocupada={false} reciente={false} onCambio={onCambio} onQuitar={() => {}} {...extra}><p>Costos</p></LineaCarrito>);
  return onCambio;
};

describe("LineaCarrito", () => {
  it("dice qué falta y deja de decirlo al completarlo", () => {
    mostrar();
    expect(screen.getByText("Falta la cantidad y el margen")).toBeTruthy();
  });
  it("muestra el motivo si no hay precio aunque esté todo lleno", () => {
    mostrar({ cantidad: "5", cotizador_margen_id: "1" });
    expect(screen.getByText("Falta la tarifa")).toBeTruthy();
  });
  it("no pide margen si ya hay un precio guardado", () => {
    mostrar({ cantidad: "5", precio_lista: "40", peso_kg: "2" });
    expect(screen.queryByText(/^Falta/)).toBeNull();
    expect(screen.getByText("= 2 kg")).toBeTruthy();
  });
  it("al pedir por kilos cambia también la venta", () => {
    const onCambio = mostrar();
    fireEvent.change(screen.getByLabelText(/pide en/), { target: { value: "kg" } });
    expect(onCambio).toHaveBeenCalledWith({ unidad_comercial: "kg", venta_por: "kilo" });
  });
  it("mantiene montados los costos con los detalles cerrados", () => {
    mostrar();
    expect(screen.getByText("Costos").parentElement!.className).toContain("hidden");
    fireEvent.click(screen.getByText("Detalles"));
    expect(screen.getByText("Costos").parentElement!.className).not.toContain("hidden");
  });
});
