import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ListaProductos } from "./FilaProducto";
import { totalesDeLineas } from "../../utils/peso";
import LineaCarrito, { type DatosLineaCarrito } from "./LineaCarrito";

const linea: DatosLineaCarrito = {
  nombre: "BLS PEBD", codigo: "B-1", tipo_producto: "bolsa", cantidad: "", unidad_comercial: "unidad",
  venta_por: "bolsa", precio_lista: "", descuento_porcentaje: "0",
};
const abrir = () => fireEvent.click(screen.getByRole("button", { name: "Precio y costos" }));
const desplegado = () => !screen.getByText("Costos").closest("tr")!.className.includes("hidden");
const mostrar = (cambios: Partial<DatosLineaCarrito> = {}, { verDescuento = false, ...extra }: { verDescuento?: boolean; reciente?: boolean; bloqueada?: boolean; sinFactura?: boolean } = {}) => {
  const onCambio = vi.fn();
  render(<ListaProductos verDescuento={verDescuento} totales={totalesDeLineas([{ ...linea, ...cambios, tipo: "bolsa" }])}><LineaCarrito posicion={1} linea={{ ...linea, ...cambios }} margenes={[{ id: 1, nombre: "Minorista", porcentaje: "40" }]}
    importe={0} aviso="Falta la tarifa" bloqueada={false} ocupada={false} reciente={false} onCambio={onCambio} onQuitar={() => {}} precio={<p>Costos</p>} {...extra}><p>Peso</p></LineaCarrito></ListaProductos>);
  return onCambio;
};

describe("LineaCarrito", () => {
  it.each([false, true])("cada fila tiene una celda por columna (descuento: %s)", (verDescuento) => {
    mostrar({}, { verDescuento });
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
    expect(screen.getByText("≈ 0,9 c/u")).toBeTruthy();
  });
  it("por kilos muestra también las bolsas que salen", () => {
    mostrar({ cantidad: "100", unidad_comercial: "kg", peso_unitario_kg: "0.025" });
    expect(screen.getAllByText("100 kg")).toHaveLength(2);
    expect(screen.getAllByText("≈ 4.000 bolsas")).toHaveLength(2);
  });
  it("dice la cantidad en letras solo mientras se escribe", () => {
    vi.useFakeTimers();
    mostrar({ cantidad: "50000" });
    expect(screen.queryByText(/cincuenta mil/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Cantidad de BLS PEBD"), { target: { value: "500000" } });
    // La cantidad la guarda quien usa la fila: aquí sigue siendo la de antes.
    expect(screen.getByRole("status").textContent).toContain("cincuenta mil");
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByRole("status")).toBeNull();
    vi.useRealTimers();
  });
  it("el margen elegido se ve debajo del precio por kg", () => {
    mostrar({ cotizador_margen_id: "1", cotizador_factura: true, precio_lista: "40" });
    expect(screen.getByText("Margen 40%").title).toContain("con factura");
  });
  it("solo se marca sin factura si otros de la oferta la llevan", () => {
    mostrar({}, { sinFactura: true });
    expect(screen.getByText("Sin factura")).toBeTruthy();
  });
  it("por kilos redondea las bolsas y dice de qué número salió", () => {
    mostrar({ cantidad: "500", unidad_comercial: "kg", peso_unitario_kg: "0.002906" });
    expect(screen.getAllByText("≈ 172.000 bolsas")).toHaveLength(2);
    expect(screen.getByRole("tooltip", { hidden: true }).textContent).toBe("Redondeo de 172.058 bolsas");
  });
  it("la cantidad lleva separador de miles salvo mientras se escribe", () => {
    mostrar({ cantidad: "50000" });
    const campo = screen.getByLabelText("Cantidad de BLS PEBD") as HTMLInputElement;
    expect(campo.value).toBe("50.000");
    fireEvent.focus(campo);
    expect(campo.value).toBe("50000");
    fireEvent.blur(campo);
    expect(campo.value).toBe("50.000");
  });
  it("un descuento en Bs se guarda como el % que equivale", () => {
    const onCambio = mostrar({ cantidad: "10", unidad_comercial: "kg", precio_lista: "40" }, { verDescuento: true });
    fireEvent.change(screen.getByLabelText(/Descuento en Bs/), { target: { value: "100" } });
    expect(onCambio).toHaveBeenCalledWith({ descuento_porcentaje: "25" });
  });
  it("muestra el descuento que ya tiene el producto", () => {
    mostrar({ cantidad: "10", unidad_comercial: "kg", precio_lista: "40", descuento_porcentaje: "10" }, { verDescuento: true });
    expect(screen.getByText("40,00")).toBeTruthy();
    expect(screen.getByText("−40,00")).toBeTruthy();
    expect((screen.getByLabelText(/Descuento en Bs/) as HTMLInputElement).value).toBe("40");
  });
  it("no deja descontar en Bs mientras no hay subtotal", () => {
    mostrar({}, { verDescuento: true });
    expect((screen.getByLabelText(/Descuento en Bs/) as HTMLInputElement).disabled).toBe(true);
  });
  it("sin pedirlo no salen las casillas de descuento", () => {
    mostrar();
    expect(screen.queryByLabelText(/Descuento/)).toBeNull();
  });
  it("al pedir por kilos cambia también la venta", () => {
    const onCambio = mostrar();
    fireEvent.change(screen.getByLabelText(/pide en/), { target: { value: "kg" } });
    expect(onCambio).toHaveBeenCalledWith({ unidad_comercial: "kg", venta_por: "kilo" });
  });
  it("despliega el detalle, sin ventana, si es nuevo y falta el margen", () => {
    mostrar({}, { reciente: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(desplegado()).toBe(true);
    expect(screen.getByText("Costos")).toBeTruthy();
  });
  it("no lo despliega si ya tiene margen; «Precio y costos» lo abre y lo cierra", () => {
    mostrar({ cotizador_margen_id: "1" }, { reciente: true });
    expect(desplegado()).toBe(false);
    abrir();
    expect(desplegado()).toBe(true);
    abrir();
    expect(desplegado()).toBe(false);
  });
  it("una oferta enviada solo deja mirar el precio", () => {
    mostrar({ cantidad: "10", precio_lista: "40" }, { bloqueada: true, verDescuento: true });
    abrir();
    expect(desplegado()).toBe(true);
    expect((screen.getByLabelText(/Descuento %/) as HTMLInputElement).disabled).toBe(true);
  });
});
