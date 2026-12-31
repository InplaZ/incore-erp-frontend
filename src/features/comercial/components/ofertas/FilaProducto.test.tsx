import { fireEvent, render, screen } from "@testing-library/react";
import { totalesDeLineas } from "../../utils/peso";
import { describe, expect, it, vi } from "vitest";
import CamposPedido, { precioDelPedido } from "./CamposPedido";
import CostosCotizador from "./CostosCotizador";
import FilaProducto, { DetalleProducto, ListaProductos, textoImpresion } from "./FilaProducto";

vi.mock("@/features/cotizador/cotizador.hooks", () => ({}));

describe("FilaProducto", () => {
  it("muestra el número si nadie dice que está completo", () => {
    render(<ListaProductos totales={totalesDeLineas([])}><FilaProducto posicion={3} nombre="BLS" codigo="B-1" detalles={<p>Medidas</p>}><td>500</td></FilaProducto></ListaProductos>);
    expect(screen.getByText("3. BLS")).toBeTruthy();
    fireEvent.click(screen.getByText("Ver detalle"));
    expect(screen.getByText("Medidas").closest("tr")!.className).not.toContain("hidden");
  });
});

describe("oferta guardada", () => {
  const linea = { cantidad: "500", unidad_comercial: "unidad", peso_kg: "10", peso_unitario_kg: "0.02", precio_lista: "40", descuento_porcentaje: "10" };
  it("muestra el descuento en el detalle y no en columnas", () => {
    const totales = totalesDeLineas([{ ...linea, tipo: "bolsa" }]);
    const onActualizar = vi.fn();
    render(<ListaProductos totales={totales}><FilaProducto posicion={1} nombre="BLS" codigo="B-1" onActualizar={onActualizar} onQuitar={() => {}} detalles={<DetalleProducto moneda="Bs" linea={linea} producto={{ impresion: true, cara_impresion: "dos_caras", colores_cara_a: 1, colores_cara_b: 2, color_impresion: ["rojo", "azul"] }} />}><td>500</td></FilaProducto></ListaProductos>);
    expect(screen.queryByText("Desc. %")).toBeNull();
    expect(screen.getByText("Descuento (10%)")).toBeTruthy();
    expect(screen.getByText("− Bs 40,00")).toBeTruthy();
    expect(screen.getByText("Bs 360,00")).toBeTruthy();
    expect(screen.getByText("2 caras: 1 y 2 colores (rojo, azul)")).toBeTruthy();
    expect(screen.queryByText("Imagen del producto")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Actualizar BLS" }));
    expect(onActualizar).toHaveBeenCalled();
  });
  it("sin descuento solo muestra el importe", () => {
    render(<DetalleProducto moneda="Bs" linea={{ ...linea, descuento_porcentaje: "0" }} producto={{ impresion: false }} />);
    expect(screen.getByText("Sin impresión")).toBeTruthy();
    expect(screen.queryByText("Subtotal")).toBeNull();
    expect(screen.queryByText(/Descuento/)).toBeNull();
  });
});

describe("textoImpresion", () => {
  it("lee las caras y los colores como se guardan", () => {
    expect(textoImpresion({ impresion: true, cara_impresion: "una_cara", colores_cara_a: 2 })).toBe("1 cara, 2 colores");
    expect(textoImpresion({ impresion: true, cara_impresion: "dos_caras", color_impresion: ["rojo"] })).toBe("2 caras, 1 color (rojo)");
    expect(textoImpresion({ impresion: false, colores_cara_a: 2 })).toBe("Sin impresión");
  });
});

describe("totalesDeLineas", () => {
  const linea = { tipo: "bolsa" as const, unidad_comercial: "unidad", cantidad: "500", peso_kg: "10", peso_unitario_kg: "0.02", precio_lista: "40", descuento_porcentaje: "10" };
  it("suma kilos, bolsas, subtotal e importe", () => {
    const porKg = { ...linea, unidad_comercial: "kg", cantidad: "5", peso_kg: "5", descuento_porcentaje: "0" };
    expect(totalesDeLineas([linea, porKg])).toEqual({ kilos: 15, unidades: ["≈ 750 bolsas"], conDescuento: true, subtotal: 600, importe: 560 });
  });
  it("suma aparte bolsas y rollos, y no da kilos si falta un peso", () => {
    const rollo = { ...linea, tipo: "bobina" as const, unidad_comercial: "bobina", peso_kg: null };
    expect(totalesDeLineas([linea, rollo])).toMatchObject({ kilos: undefined, unidades: ["500 bolsas", "500 rollos"], subtotal: 400 });
    expect(totalesDeLineas([linea, { ...rollo, unidad_comercial: "kg", peso_unitario_kg: null }]).unidades).toEqual(["500 bolsas"]);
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

describe("CostosCotizador", () => {
  it("sin margen muestra el costo y deja el precio pendiente; con margen, lo que suma cada paso", () => {
    const costo = { material: 26.24, impresion: 2.15, manoObra: 6.15, indirectos: 1.39, costoBase: 35.93 };
    const base = { valor: {}, margenes: cotizador.margenes, manoObra: "6.15", costosIndirectos: "1.39", impresion: "1 cara, 2 colores", costo, onCambio: () => {} };
    const { rerender } = render(<CostosCotizador {...base} faltaMargen />);
    expect(screen.getByText("Impresión: 1 cara, 2 colores").nextSibling!.textContent).toBe("2,15");
    expect(screen.getByText("35,93")).toBeTruthy();
    expect(screen.getByText("Precio por kg").nextSibling!.textContent).toBe("—");
    rerender(<CostosCotizador {...base} faltaMargen={false} desglose={{ ...costo, margen: { porcentaje: 25, monto: 8.9825 }, factura: 7.186, porcentajeFactura: 16, precio: 52.0985 }} />);
    expect(screen.getByText("+ 8,98")).toBeTruthy();
    expect(screen.getByText("+ 7,19")).toBeTruthy();
    expect(screen.getByLabelText("Incluir factura (16 %)")).toBeTruthy();
    expect(screen.getByText("Precio sin factura").nextSibling!.textContent).toBe("44,91");
    expect(screen.getByText("Precio por kg").nextSibling!.textContent).toBe("52,10");
  });
  const mostrar = (valor = {}) => {
    const onCambio = vi.fn();
    render(<CostosCotizador valor={valor} margenes={cotizador.margenes} faltaMargen={false} manoObra="6.1500" costosIndirectos="1.3900" onCambio={onCambio} />);
    return onCambio;
  };
  it("deja borrar la mano de obra para escribir otra", () => {
    const onCambio = mostrar({ cotizador_mano_obra_kg: "6.1500" });
    const campo = screen.getByLabelText(/Mano de obra/) as HTMLInputElement;
    expect(campo.value).toBe("6.15");
    fireEvent.change(campo, { target: { value: "" } });
    expect(campo.value).toBe("");
    fireEvent.change(campo, { target: { value: "7.5" } });
    expect(onCambio).toHaveBeenLastCalledWith({ cotizador_mano_obra_kg: "7.5" });
  });
  it("al cambiar un costo muestra el normal y permite volver a él", () => {
    const onCambio = mostrar({ cotizador_costos_indirectos_kg: "2" });
    fireEvent.click(screen.getByText("Restablecer"));
    expect(onCambio).toHaveBeenCalledWith({ cotizador_costos_indirectos_kg: "" });
  });
});
