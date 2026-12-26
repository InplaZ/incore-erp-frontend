import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const crear = vi.fn();
const actualizar = vi.fn();
const planta = {
  id: 3, cuenta_comercial: 1, alias: "Planta", departamento: "LP", ciudad: "El Alto", direccion: "Distrito 1",
  latitud: null, longitud: null, principal: true, activo: true,
};
vi.mock("../comercial.hooks", () => ({
  useUbicacionesCuentaComercial: () => ({ data: [planta], isLoading: false, isError: false }),
  useCreateUbicacionCuentaComercial: () => ({ mutateAsync: crear, isPending: false }),
  useUpdateUbicacionCuentaComercial: () => ({ mutateAsync: actualizar, mutate: vi.fn(), isPending: false }),
  useDesactivarUbicacionCuentaComercial: () => ({ mutate: vi.fn(), isPending: false }),
}));

import UbicacionesComercialesSection from "./UbicacionesComercialesSection";

const campo = (nombre: string) => screen.getByLabelText(nombre) as HTMLInputElement;
const escribir = (nombre: string, value: string) => fireEvent.change(campo(nombre), { target: { value } });
const pulsar = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  crear.mockReset().mockResolvedValue({});
  actualizar.mockReset().mockResolvedValue({});
  render(<UbicacionesComercialesSection cuentaComercialId={1} puedeEditar />);
});
afterEach(cleanup);

it("agrega una dirección en una ventana y la cierra al guardar", async () => {
  expect(screen.queryByRole("dialog")).toBeNull();
  pulsar("Agregar dirección");
  expect(screen.getByRole("dialog", { name: "Nueva dirección" })).toBeTruthy();
  escribir("Ciudad", "Montero");
  pulsar("Guardar dirección");
  expect(screen.getByRole("alert").textContent).toBe("Falta completar el alias del lugar.");
  escribir("Alias del lugar *", "Almacén");
  pulsar("Guardar dirección");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(crear.mock.calls[0][0]).toMatchObject({ cuenta_comercial: 1, alias: "Almacén", ciudad: "Montero", departamento: "SC" });
});

it("edita en la misma ventana y cancelar no guarda", async () => {
  pulsar("Editar dirección");
  expect(campo("Alias del lugar *").value).toBe("Planta");
  escribir("Alias del lugar *", "Otra");
  pulsar("Cancelar");
  pulsar("Editar dirección");
  expect(campo("Alias del lugar *").value).toBe("Planta");
  escribir("Dirección", "Av. Panorámica");
  pulsar("Guardar dirección");
  await waitFor(() => expect(actualizar).toHaveBeenCalledOnce());
  expect(actualizar.mock.calls[0][0]).toMatchObject({ id: 3, data: { alias: "Planta", direccion: "Av. Panorámica" } });
});
