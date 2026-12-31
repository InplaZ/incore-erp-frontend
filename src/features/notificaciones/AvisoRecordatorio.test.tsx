import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import type { NotificacionApi } from "./notificaciones.api";
import AvisoRecordatorio from "./AvisoRecordatorio";

const aviso = (id: number, datos: Partial<NotificacionApi> = {}): NotificacionApi => ({
  id, usuario: 2, tipo: "recordatorio_actividad", titulo: `Llamada ${id}`, mensaje: "Preguntar por el pago", prioridad: "alta",
  entidad_tipo: "actividad", entidad_id: 9, leida: false, fecha_creacion: "2027-01-05T14:00:00Z", fecha_lectura: null, ...datos,
});
const Ruta = () => <p>ruta {useLocation().pathname}</p>;
const leida = vi.fn();
const abrir = (notificaciones: NotificacionApi[]) => render(
  <MemoryRouter><AvisoRecordatorio notificaciones={notificaciones} onLeida={leida} /><Ruta /></MemoryRouter>,
);
afterEach(() => { cleanup(); leida.mockReset(); });

it("muestra de a uno, y al cerrarlo queda leído", () => {
  abrir([aviso(1), aviso(2)]);
  expect(screen.getByText("Llamada 1")).toBeTruthy();
  expect(screen.queryByText("Llamada 2")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Cerrar notificación" }));
  expect(leida).toHaveBeenCalledWith(1);
  expect(screen.getByText("Llamada 2")).toBeTruthy();
});

it("lleva a la agenda", () => {
  abrir([aviso(1)]);
  fireEvent.click(screen.getByRole("button", { name: "Ver en Mi agenda" }));
  expect(screen.getByText("ruta /agenda")).toBeTruthy();
  expect(leida).toHaveBeenCalledWith(1);
});

it("no aparece con lo leído ni con otros avisos", () => {
  abrir([aviso(1, { leida: true }), aviso(2, { tipo: "reclamo_asignado" })]);
  expect(screen.queryByRole("status")).toBeNull();
});
