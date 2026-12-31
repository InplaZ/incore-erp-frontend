import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import Toast from "./Toast";

const onClose = vi.fn();
const pasan = (segundos: number) => act(() => { vi.advanceTimersByTime(segundos * 1000); });

beforeEach(() => { vi.useFakeTimers(); onClose.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("lo que salió bien se cierra solo, aunque la pantalla se vuelva a dibujar", () => {
  const { rerender } = render(<Toast open title="Quedó agendada" onClose={() => onClose()} />);
  pasan(3);
  rerender(<Toast open title="Quedó agendada" onClose={() => onClose()} />);
  expect(onClose).not.toHaveBeenCalled();
  pasan(1);
  expect(onClose).toHaveBeenCalledOnce();
});

it("con un botón da más tiempo, y espera si la acción está en curso", () => {
  const accion = { texto: "Deshacer", onClick: vi.fn() };
  const { rerender } = render(<Toast open title="Actividad cancelada" accion={accion} onClose={onClose} />);
  pasan(7);
  rerender(<Toast open title="Actividad cancelada" accion={accion} enCurso onClose={onClose} />);
  pasan(60);
  expect(onClose).not.toHaveBeenCalled();
});

it.each(["warning", "error"] as const)("un aviso de tipo %s espera a que lo cierren", (type) => {
  render(<Toast open type={type} title="No se pudo guardar" onClose={onClose} />);
  pasan(60);
  expect(onClose).not.toHaveBeenCalled();
});
