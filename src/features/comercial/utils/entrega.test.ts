import { describe, expect, it } from "vitest";
import { diasCreditoDeFormaPago, fechaRecordatorioEnvio, plazoEntregaValido, sumarPlazoEntrega } from "./entrega";

describe("plazo de entrega", () => {
  it("acepta de 2 a 20 días", () => {
    expect(["2", "15", "20"].every(plazoEntregaValido)).toBe(true);
    expect(["", "0", "1", "21", "2.5", "abc"].some(plazoEntregaValido)).toBe(false);
  });

  it("cuenta días calendario y hábiles", () => {
    const miercoles = new Date(2026, 11, 23, 22);
    expect(sumarPlazoEntrega(miercoles, 15, "calendario")).toBe("2027-01-07");
    expect(sumarPlazoEntrega(miercoles, 3, "habiles")).toBe("2026-12-28");
  });

  it("propone el recordatorio al segundo día", () => {
    expect(fechaRecordatorioEnvio(new Date(2026, 11, 30))).toBe("2027-01-01");
  });

  it("obtiene el crédito desde la forma de pago", () => {
    expect(diasCreditoDeFormaPago("Crédito 15 días")).toBe(15);
    expect(diasCreditoDeFormaPago("50% anticipo / saldo entrega")).toBe(0);
    expect(diasCreditoDeFormaPago(undefined)).toBe(0);
  });
});
