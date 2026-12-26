import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { CuentaComercial } from "../../comercial.types";
import NuevaOfertaModal from "./NuevaOfertaModal";

vi.mock("../NuevaCuentaComercialWizard", () => ({ default: () => null }));

const contacto = (id: number, nombres: string, extra = {}) =>
  ({ id, nombres, apellido_paterno: "", apellido_materno: "", cargo: "", area: "", telefono: "", correo: "", activo: true, es_principal: false, ...extra });
const cuenta = (id: number, nombre: string, contactos: unknown[] = [], extra = {}) =>
  ({ id, tipo_persona: "juridica", nombre_comercial: nombre, razon_social: "", estado: "activo", puede_editar: true, contactos, ...extra }) as unknown as CuentaComercial;
const CUENTAS = [
  cuenta(1, "Tauro", [contacto(11, "Omar"), contacto(12, "Rafael", { es_principal: true }), contacto(13, "Antiguo", { activo: false })]),
  cuenta(2, "Solares"),
  cuenta(3, "De otro ejecutivo", [], { puede_editar: false }),
];
const continuar = vi.fn();

function Pantalla() {
  const [elegido, setElegido] = useState<[number | null, number | null]>([null, null]);
  return <NuevaOfertaModal open cuentas={CUENTAS} cuentaId={elegido[0]} contactoId={elegido[1]} onSelect={(...valor) => setElegido(valor)} onContinue={() => continuar(...elegido)} onCancel={() => undefined} />;
}
const cliente = (nombre: RegExp) => screen.getByRole("button", { name: nombre });
const seguir = () => fireEvent.click(cliente(/Continuar/));
afterEach(() => { cleanup(); continuar.mockReset(); });

it("muestra los contactos del cliente elegido y envía ambos", () => {
  render(<Pantalla />);
  expect(screen.queryByText("De otro ejecutivo")).toBeNull();
  expect((cliente(/Continuar/) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(cliente(/Tauro/));
  expect(screen.getAllByRole("radio")).toHaveLength(3);
  seguir();
  expect(continuar).toHaveBeenLastCalledWith(1, null);
  fireEvent.click(screen.getByRole("radio", { name: /Omar/ }));
  seguir();
  expect(continuar).toHaveBeenLastCalledWith(1, 11);
});

it("al buscar a una persona, la deja elegida con su empresa", () => {
  render(<Pantalla />);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "rafael" } });
  expect(screen.queryByText("Solares")).toBeNull();
  fireEvent.click(cliente(/Contacto: Rafael/));
  seguir();
  expect(continuar).toHaveBeenLastCalledWith(1, 12);
});

it("cambiar de cliente quita el contacto anterior", () => {
  render(<Pantalla />);
  fireEvent.click(cliente(/Tauro/));
  fireEvent.click(screen.getByRole("radio", { name: /Omar/ }));
  fireEvent.click(cliente(/Solares/));
  seguir();
  expect(continuar).toHaveBeenLastCalledWith(2, null);
});
