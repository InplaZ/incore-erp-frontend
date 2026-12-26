import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CuentaComercial } from "../comercial.types";

const guardar = vi.fn();
const cerrar = vi.fn();
vi.mock("../comercial.hooks", () => ({
  useUpdateCuentaComercial: () => ({ mutateAsync: guardar, isPending: false }),
  useEjecutivosComerciales: () => ({ data: [], isLoading: false }),
}));

import FichaGeneralEditable from "./FichaGeneralEditable";

const antigua = {
  id: 1, puede_editar: true, tipo_persona: "juridica", documento_identidad: "ci", numero_documento: "123 LP",
  complemento_documento: "", nombre_comercial: "El Ceibo", telefono: "2456789 int. 3", correo: "", fecha_alta: "2026-01-01T10:00:00Z",
} as unknown as CuentaComercial;
const escribir = (nombre: string, value: string) => fireEvent.change(screen.getByLabelText(nombre), { target: { value } });
const enviar = () => fireEvent.click(screen.getByRole("button", { name: "Guardar datos" }));

beforeEach(() => { guardar.mockReset().mockResolvedValue({}); cerrar.mockReset(); render(<FichaGeneralEditable cuenta={antigua} onCerrar={cerrar} onGuardado={cerrar} />); });
afterEach(cleanup);

it("un dato antiguo sin tocar no impide guardar la ficha", async () => {
  escribir("Alias", "Ceibo");
  enviar();
  await waitFor(() => expect(cerrar).toHaveBeenCalledOnce());
  expect(guardar.mock.calls[0][0].data).toMatchObject({ alias: "Ceibo", numero_documento: "123 LP", telefono: "2456789 int. 3" });
});

it("si se cambia el teléfono, debe cumplir la regla del país", async () => {
  escribir("Teléfono general", "2245678");
  enviar();
  expect(screen.getAllByText(/Bolivia debe tener 8 números; tiene 7/).length).toBeGreaterThan(0);
  expect(guardar).not.toHaveBeenCalled();
  escribir("Teléfono general", "22456789");
  enviar();
  await waitFor(() => expect(guardar).toHaveBeenCalledOnce());
  expect(guardar.mock.calls[0][0].data.telefono).toBe("+591 22456789");
});

it("si no se puede guardar, lo dice arriba y no cierra la ventana", async () => {
  guardar.mockRejectedValue(new Error("Ya existe un cliente con este documento"));
  enviar();
  expect((await screen.findByRole("alert")).textContent).toMatch(/Ya existe un cliente/);
  expect(cerrar).not.toHaveBeenCalled();
});
