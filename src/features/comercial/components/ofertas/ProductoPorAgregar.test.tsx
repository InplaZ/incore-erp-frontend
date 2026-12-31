import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrecioCalculado } from "../../utils/precioCotizador";
import { ListaProductos } from "./FilaProducto";
import ProductoPorAgregar from "./ProductoPorAgregar";

const producto = { nombre: "Bolsa verde", codigo: "123474", tipo: "bolsa" as const, especificacion: { color_bolsa: "VERDDEE" } };
const pedido = { cantidad: "1000", unidad_comercial: "unidad", precio_lista: "", descuento_porcentaje: "0", cotizador_margen_id: "1" };
const onGuardar = vi.fn(), onDescartar = vi.fn(), onCambio = vi.fn();

function mostrar(calculado: PrecioCalculado, cambios = {}) {
  const totales = { unidades: [], kilos: 0, subtotal: 0, importe: 0, conDescuento: false };
  render(<ListaProductos totales={totales}><ProductoPorAgregar
    posicion={2} producto={producto} pedido={{ ...pedido, ...cambios }} peso={{ peso_total_kg: "20", peso_unitario_kg: "0.02" }}
    cotizador={{ calcular: () => calculado, margenes: [{ id: 1, nombre: "Mayorista", porcentaje: "25", activo: true }] as never, manoObra: "6", costosIndirectos: "1" }}
    sinFactura={false} guardando={false} error="" onCambio={onCambio} onGuardar={onGuardar} onDescartar={onDescartar}
  ><i /></ProductoPorAgregar></ListaProductos>);
}

describe("ProductoPorAgregar", () => {
  beforeEach(() => vi.clearAllMocks());

  it("se llena en la fila y se guarda cuando tiene precio", () => {
    mostrar({ precio: "40", motivo: "" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("800,00")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Cantidad de Bolsa verde"), { target: { value: "500" } });
    expect(onCambio).toHaveBeenCalledWith({ cantidad: "500" });
    fireEvent.click(screen.getByRole("button", { name: "Guardar producto" }));
    expect(onGuardar).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(onDescartar).toHaveBeenCalledOnce();
  });

  it("sin material de cotización dice qué color revisar y no deja guardar", () => {
    mostrar({ precio: null, motivo: "material" });
    expect(screen.getAllByText(/Revisa el color «VERDDEE» en Productos/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Guardar producto" })).toBeDisabled();
  });
});
