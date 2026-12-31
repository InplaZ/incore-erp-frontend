import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ListaProductos } from "./FilaProducto";
import { totalesDeLineas } from "../../utils/peso";
import LineaCarrito, { type DatosLineaCarrito } from "./LineaCarrito";

const linea: DatosLineaCarrito = {
  nombre: "BLS PEBD", codigo: "B-1", tipo_producto: "bolsa", cantidad: "", unidad_comercial: "unidad",
  venta_por: "bolsa", precio_lista: "", descuento_porcentaje: "0",
};
const editar = () => fireEvent.click(screen.getByRole("button", { name: "Editar BLS PEBD" }));
const mostrar = (cambios: Partial<DatosLineaCarrito> = {}, extra: { reciente?: boolean; bloqueada?: boolean } = {}) => {
  const onCambio = vi.fn();
  render(<ListaProductos totales={totalesDeLineas([{ ...linea, ...cambios, tipo: "bolsa" }])}><LineaCarrito posicion={1} linea={{ ...linea, ...cambios }} margenes={[{ id: 1, nombre: "Minorista", porcentaje: "40", activo: true }]}
    importe={0} aviso="Falta la tarifa" bloqueada={false} ocupada={false} reciente={false} onCambio={onCambio} onQuitar={() => {}} precio={<p>Costos</p>} {...extra}><p>Peso</p></LineaCarrito></ListaProductos>);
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
    expect(screen.getByText("Precio por bolsa").nextSibling!.textContent).toBe("Bs 0,9");
  });
  it("por kilos muestra también las bolsas que salen", () => {
    mostrar({ cantidad: "100", unidad_comercial: "kg", peso_unitario_kg: "0.025" });
    expect(screen.getAllByText("100 kg")).toHaveLength(2);
    expect(screen.getByText(/^≈ 4\.?000 bolsas$/)).toBeTruthy();
  });
  it("un descuento en Bs se guarda como el % que equivale", () => {
    const onCambio = mostrar({ cantidad: "10", unidad_comercial: "kg", precio_lista: "40" });
    editar();
    fireEvent.change(screen.getByLabelText(/Descuento en Bs/), { target: { value: "100" } });
    expect(onCambio).toHaveBeenCalledWith({ descuento_porcentaje: "25" });
  });
  it("muestra el descuento que ya tiene el producto", () => {
    mostrar({ cantidad: "10", unidad_comercial: "kg", precio_lista: "40", descuento_porcentaje: "10" });
    expect(screen.getByText("− Bs 40,00")).toBeTruthy();
    expect(screen.getByText("36,00")).toBeTruthy();
    editar();
    expect((screen.getByLabelText(/Descuento en Bs/) as HTMLInputElement).value).toBe("40");
  });
  it("no deja descontar en Bs mientras no hay subtotal", () => {
    mostrar();
    editar();
    expect((screen.getByLabelText(/Descuento en Bs/) as HTMLInputElement).disabled).toBe(true);
  });
  it("al pedir por kilos cambia también la venta", () => {
    const onCambio = mostrar();
    fireEvent.change(screen.getByLabelText(/pide en/), { target: { value: "kg" } });
    expect(onCambio).toHaveBeenCalledWith({ unidad_comercial: "kg", venta_por: "kilo" });
  });
  it("abre la ventana sola si es nuevo y falta el margen", () => {
    mostrar({}, { reciente: true });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
  it("no la abre si ya tiene margen, y el detalle dice cuál es", () => {
    mostrar({ cotizador_margen_id: "1", cotizador_factura: true }, { reciente: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("40% con factura")).toBeTruthy();
  });
  it("al cancelar vuelve lo que había y al aplicar se queda", () => {
    const onCambio = mostrar({ cantidad: "10", precio_lista: "40", descuento_porcentaje: "5" });
    editar();
    fireEvent.click(screen.getByText("Cancelar"));
    expect(onCambio).toHaveBeenCalledWith(expect.objectContaining({ precio_lista: "40", descuento_porcentaje: "5" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    onCambio.mockClear();
    editar();
    fireEvent.click(screen.getByText("Aplicar"));
    expect(onCambio).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("una oferta enviada solo deja mirar el precio", () => {
    const onCambio = mostrar({ cantidad: "10", precio_lista: "40" }, { bloqueada: true });
    fireEvent.click(screen.getByRole("button", { name: "Ver el precio de BLS PEBD" }));
    expect((screen.getByLabelText(/Descuento %/) as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByText("Cerrar"));
    expect(onCambio).not.toHaveBeenCalled();
  });
});
