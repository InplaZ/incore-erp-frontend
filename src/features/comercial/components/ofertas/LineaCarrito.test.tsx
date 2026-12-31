import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ListaProductos } from "./FilaProducto";
import { totalesDeLineas } from "../../utils/peso";
import LineaCarrito, { type DatosLineaCarrito } from "./LineaCarrito";

const linea: DatosLineaCarrito = {
  nombre: "BLS PEBD", codigo: "B-1", tipo_producto: "bolsa", cantidad: "", unidad_comercial: "unidad",
  venta_por: "bolsa", precio_lista: "", descuento_porcentaje: "0",
};
const mostrar = (cambios: Partial<DatosLineaCarrito> = {}, { verDescuento = false, ...extra }: { verDescuento?: boolean } = {}) => {
  const onCambio = vi.fn();
  render(<ListaProductos verDescuento={verDescuento} totales={totalesDeLineas([{ ...linea, ...cambios, tipo: "bolsa" }])}><LineaCarrito posicion={1} linea={{ ...linea, ...cambios }} margenes={[{ id: 1, nombre: "Minorista", porcentaje: "40", activo: true }]}
    importe={0} aviso="Falta la tarifa" bloqueada={false} ocupada={false} reciente={false} onCambio={onCambio} onQuitar={() => {}} {...extra}><p>Costos</p></LineaCarrito></ListaProductos>);
  return onCambio;
};

describe("LineaCarrito", () => {
  it("cada fila tiene una celda por columna", () => {
    mostrar();
    const filas = screen.getAllByRole("row");
    expect(filas[1].children.length).toBe(filas[0].children.length);
  });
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
    expect(screen.getAllByText("2 kg")).toHaveLength(2);
  });
  it("por unidades muestra el peso de cada bolsa, el total y el precio por bolsa con descuento", () => {
    mostrar({ cantidad: "6000", precio_lista: "40", descuento_porcentaje: "10", peso_kg: "150", peso_unitario_kg: "0.025" });
    expect(screen.getByText("0,025 c/u")).toBeTruthy();
    expect(screen.getAllByText("150 kg")).toHaveLength(2);
    expect(screen.getByText(/^≈ .* c\/u$/).textContent).toBe("≈ 0,9 c/u");
  });
  it("por kilos muestra también las bolsas que salen", () => {
    mostrar({ cantidad: "100", unidad_comercial: "kg", peso_unitario_kg: "0.025" });
    expect(screen.getAllByText("100 kg")).toHaveLength(2);
    expect(screen.getByText(/^≈ 4\.?000 bolsas$/)).toBeTruthy();
  });
  it("un descuento en Bs se guarda como el % que equivale", () => {
    const onCambio = mostrar({ cantidad: "10", unidad_comercial: "kg", precio_lista: "40" }, { verDescuento: true });
    expect(screen.getAllByText("400,00").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(/Descuento en Bs/), { target: { value: "100" } });
    expect(onCambio).toHaveBeenCalledWith({ descuento_porcentaje: "25" });
  });
  it("muestra el descuento sin pedirlo si el producto ya lo tiene", () => {
    mostrar({ cantidad: "10", unidad_comercial: "kg", precio_lista: "40", descuento_porcentaje: "10" });
    expect((screen.getByLabelText(/Descuento en Bs/) as HTMLInputElement).value).toBe("40");
  });
  it("sin descuento no muestra sus casillas ni el subtotal", () => {
    mostrar();
    expect(screen.queryByLabelText(/Descuento en Bs/)).toBeNull();
    expect(screen.queryByText("Subtotal")).toBeNull();
  });
  it("no deja descontar en Bs mientras no hay subtotal", () => {
    mostrar({}, { verDescuento: true });
    expect((screen.getByLabelText(/Descuento en Bs/) as HTMLInputElement).disabled).toBe(true);
  });
  it("al pedir por kilos cambia también la venta", () => {
    const onCambio = mostrar();
    fireEvent.change(screen.getByLabelText(/pide en/), { target: { value: "kg" } });
    expect(onCambio).toHaveBeenCalledWith({ unidad_comercial: "kg", venta_por: "kilo" });
  });
  it("abre «Precio y costos» si falta el margen y lo deja cerrado si ya está", () => {
    mostrar();
    expect(screen.getByText("Costos").closest("tr")!.className).not.toContain("hidden");
    fireEvent.click(screen.getByText("Precio y costos"));
    expect(screen.getByText("Costos").closest("tr")!.className).toContain("hidden");
  });
  it("con margen empieza cerrado y la fila dice si lleva factura", () => {
    mostrar({ cotizador_margen_id: "1", cotizador_factura: true });
    expect(screen.getByText("Costos").closest("tr")!.className).toContain("hidden");
    expect(screen.getByText("Con factura")).toBeTruthy();
  });
});
