import { expect, it } from "vitest";

import { plazoEntrega } from "./pedidos.model";

const ahora = new Date(2026, 11, 28, 23, 30);
const plazo = (fecha: string, estado = "confirmado") => plazoEntrega({ fecha_entrega_comprometida: fecha, estado } as never, ahora);

it("cuenta los días por fecha, no por horas", () => {
  expect(plazo("2026-12-29")).toEqual({ texto: "En 1 día", atrasado: false });
  expect(plazo("2026-12-28")).toEqual({ texto: "Es hoy", atrasado: false });
  expect(plazo("2026-12-25")).toEqual({ texto: "Atrasado 3 días", atrasado: true });
});

it("no aplica sin fecha ni en un pedido terminado", () => {
  expect(plazo("")).toBeNull();
  expect(plazo("2026-12-25", "finalizado")).toBeNull();
  expect(plazo("2026-12-25", "cancelado")).toBeNull();
});
