import { expect, it } from "vitest";

import type { Pedido } from "../comercial.types";
import { plazoEntrega } from "./pedidos.model";

const plazo = (dias: number, riesgo: NonNullable<Pedido["entrega"]>["riesgo"]) => plazoEntrega({ entrega: { dias, riesgo } });

it("escribe los días que faltan", () => {
  expect([[15, "en_plazo"], [1, "riesgo_critico"], [0, "riesgo_critico"], [-1, "atrasado"], [-3, "atrasado"]]
    .map(([dias, riesgo]) => plazo(dias as number, riesgo as "atrasado")?.texto))
    .toEqual(["En 15 días", "Mañana", "Es hoy", "Atrasado 1 día", "Atrasado 3 días"]);
});

it("solo alerta cuando hay riesgo", () => {
  expect(plazo(4, "en_plazo")?.alerta).toBeNull();
  expect(plazo(3, "riesgo_atraso")?.alerta?.nombre).toContain("En riesgo");
  expect(plazo(1, "riesgo_critico")?.alerta?.nombre).toContain("crítico");
});

it("no aplica en un pedido terminado", () => {
  expect(plazoEntrega({ entrega: null })).toBeNull();
});
