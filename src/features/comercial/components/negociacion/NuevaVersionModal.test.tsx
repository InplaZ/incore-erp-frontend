import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import NuevaVersionModal from "./NuevaVersionModal";

afterEach(cleanup);

it("distingue el cambio del cliente de una corrección y pide qué cambia", () => {
  const confirmar = vi.fn();
  render(<NuevaVersionModal motivoInicial="cambio_cliente" oferta="OF-1 · V1" guardando={false} onClose={vi.fn()} onConfirmar={confirmar} />);
  const boton = (nombre: string | RegExp) => screen.getByRole("button", { name: nombre }) as HTMLButtonElement;
  expect(boton("Preparar y editar").disabled).toBe(true);
  fireEvent.click(boton("Otro"));
  expect(boton("Preparar y editar").disabled).toBe(true); // «Otro» exige explicarlo
  fireEvent.click(boton("Otro"));
  fireEvent.click(boton(/corrección nuestra/));
  fireEvent.click(boton("Medidas"));
  fireEvent.change(screen.getByLabelText(/^Detalle/), { target: { value: " Era 1 cm menos " } });
  fireEvent.click(boton("Preparar y editar"));
  expect(confirmar).toHaveBeenCalledWith({ motivo: "correccion", aspectos: ["medidas"], detalle: "Era 1 cm menos" });
});
