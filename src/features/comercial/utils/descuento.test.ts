import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { porcentajeDeMonto, useDescuento } from "./descuento";

describe("descuento en % y en Bs", () => {
  it("rebaja exactamente el monto escrito", () => {
    for (const subtotal of [482.47974, 5789.75688, 38847, 750000.33]) {
      const porcentaje = Number(porcentajeDeMonto(100, subtotal));
      expect((subtotal * (1 - porcentaje / 100)).toFixed(2)).toBe((subtotal - 100).toFixed(2));
    }
  });
  it("no pasa del subtotal ni baja de cero", () => {
    expect(porcentajeDeMonto(900, 500)).toBe("100");
    expect(porcentajeDeMonto(-5, 500)).toBe("0");
    expect(porcentajeDeMonto(5, 0)).toBe("0");
  });
  it("cada casilla muestra el equivalente de la otra", () => {
    const { result } = renderHook(() => useDescuento({ porcentaje: "10.00000000", subtotal: 1000, onCambio: vi.fn() }));
    expect([result.current.casillaPorcentaje.value, result.current.casillaMonto.value]).toEqual(["10", "100"]);
  });
  it("respeta lo que se está escribiendo y guarda el %", () => {
    const onCambio = vi.fn();
    const { result } = renderHook(() => useDescuento({ porcentaje: "0", subtotal: 400, onCambio }));
    act(() => result.current.casillaMonto.onChange({ target: { value: "100" } }));
    expect(onCambio).toHaveBeenCalledWith("25");
    expect(result.current.casillaMonto.value).toBe("100");
  });
});
