import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { totalesDeLineas } from "../../utils/peso";
import { DescuentoGeneral, ResumenOferta } from "./ParaTodos";

const linea = { tipo: "bolsa" as const, unidad_comercial: "kg", precio_lista: "10", descuento_porcentaje: "0" };
const campo = (nombre: string) => screen.getByLabelText(nombre) as HTMLInputElement;

describe("DescuentoGeneral", () => {
  it("un monto se reparte como el mismo % para todos", () => {
    const onCambio = vi.fn();
    render(<DescuentoGeneral totales={totalesDeLineas([{ ...linea, cantidad: "90" }, { ...linea, cantidad: "10" }])} onCambio={onCambio} />);
    fireEvent.change(campo("Descuento en Bs para todos"), { target: { value: "100" } });
    expect(onCambio).toHaveBeenLastCalledWith("10");
    fireEvent.change(campo("Descuento % para todos"), { target: { value: "5" } });
    expect(onCambio).toHaveBeenLastCalledWith("5");
  });
  it("con descuento en un solo producto muestra el que resulta sobre el total", () => {
    render(<DescuentoGeneral totales={totalesDeLineas([{ ...linea, cantidad: "90" }, { ...linea, cantidad: "10", descuento_porcentaje: "20" }])} onCambio={() => {}} />);
    expect([campo("Descuento % para todos").value, campo("Descuento en Bs para todos").value]).toEqual(["2", "20"]);
  });
});

describe("ResumenOferta", () => {
  const base = { de: 3, bloqueada: false, totales: { subtotal: 1160, importe: 1160 } };
  it("dice cuántos llevan factura y al marcarla la pone en todos", () => {
    const onFactura = vi.fn();
    const { rerender } = render(<ResumenOferta {...base} con={2} factura={160} onFactura={onFactura} />);
    fireEvent.click(screen.getByLabelText("Factura en 2 de 3"));
    expect(onFactura).toHaveBeenLastCalledWith(true);
    rerender(<ResumenOferta {...base} con={3} factura={160} onFactura={onFactura} />);
    fireEvent.click(screen.getByLabelText("Oferta con factura"));
    expect(onFactura).toHaveBeenLastCalledWith(false);
  });
  it("explica el total solo si hay factura o descuento", () => {
    const { rerender } = render(<ResumenOferta {...base} con={0} factura={0} onFactura={() => {}} />);
    expect(screen.queryByText("Sin factura")).toBeNull();
    rerender(<ResumenOferta {...base} con={3} factura={160} porcentajeFactura={16} totales={{ subtotal: 1160, importe: 1060 }} onFactura={() => {}} />);
    expect(screen.getByText("Sin factura").nextSibling!.textContent).toBe("Bs 1.000,00");
    expect(screen.getByText("Factura (16 %)").nextSibling!.textContent).toBe("+ 160,00");
    expect(screen.getByText("Descuento").nextSibling!.textContent).toBe("− 100,00");
  });
});
