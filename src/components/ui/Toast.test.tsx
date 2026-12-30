import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import Toast from "./Toast";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("con segundos se cierra solo, aunque la pantalla se vuelva a dibujar", () => {
  const onClose = vi.fn();
  const { rerender } = render(<Toast open title="Quedó agendada" segundos={4} onClose={() => onClose()} />);
  act(() => { vi.advanceTimersByTime(3000); });
  rerender(<Toast open title="Quedó agendada" segundos={4} onClose={() => onClose()} />);
  expect(onClose).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(1000); });
  expect(onClose).toHaveBeenCalledOnce();
});

it("sin segundos espera a que lo cierren", () => {
  const onClose = vi.fn();
  render(<Toast open title="Llamada a las 09:00" onClose={onClose} />);
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(onClose).not.toHaveBeenCalled();
});
