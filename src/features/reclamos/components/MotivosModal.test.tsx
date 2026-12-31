import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/app/errors/app-error";

const api = vi.hoisted(() => ({ list: vi.fn(), crear: vi.fn(), activar: vi.fn(), crearOpcion: vi.fn(), activarOpcion: vi.fn() }));
vi.mock("../reclamos.api", () => ({ categoriasReclamoApi: api, reclamosApi: {} }));

import MotivosModal from "./MotivosModal";

const categoria = (id: number, dirigido_a: string, nombre: string) => ({
  id, dirigido_a, nombre, investiga: dirigido_a === "persona" ? "ventas" : "produccion", activa: true, opciones: [{ id: id * 10, nombre: `Motivo ${id}`, afecta_producto: true, activa: true }],
});
const abrir = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MotivosModal onClose={vi.fn()} /></QueryClientProvider>);

describe("MotivosModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((llamada) => llamada.mockReset().mockResolvedValue(categoria(1, "producto", "Impresión")));
    api.list.mockResolvedValue([categoria(1, "producto", "Impresión"), categoria(2, "persona", "Atención")]);
  });
  afterEach(cleanup);

  it("separa producto y persona, y desactiva sin ofrecer eliminar", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /^Impresión/ }));
    expect(screen.queryByText("Atención")).toBeNull();
    expect(screen.queryByRole("button", { name: /Eliminar/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Desactivar Motivo 1" }));
    await waitFor(() => expect(api.activarOpcion).toHaveBeenCalledWith(1, 10, false));
    await waitFor(() => expect(screen.getByRole("button", { name: "Desactivar Impresión" })).toHaveProperty("disabled", false));
    fireEvent.click(screen.getByRole("button", { name: "Desactivar Impresión" }));
    await waitFor(() => expect(api.activar).toHaveBeenCalledWith(1, false));
  });

  it("agrega con Enter y, si falla, conserva lo escrito", async () => {
    api.crearOpcion.mockRejectedValue(new AppError("UNKNOWN_ERROR", "x", { details: { nombre: ["Ya existe uno con ese nombre."] } }));
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: /^Impresión/ }));
    const campo = screen.getByLabelText("Agregar un motivo");
    fireEvent.change(campo, { target: { value: " Manchas " } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect((await screen.findByRole("alert")).textContent).toContain("Ya existe");
    expect(api.crearOpcion).toHaveBeenCalledWith(1, "Manchas", true);
    expect(campo).toHaveProperty("value", " Manchas ");
  });

  it("solo contra una persona pregunta quién investiga", async () => {
    abrir();
    await screen.findByText("Impresión");
    expect(screen.queryByLabelText(/Quién investiga/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Una persona" }));
    fireEvent.change(screen.getByLabelText(/Quién investiga/), { target: { value: "produccion" } });
    fireEvent.change(screen.getByLabelText("Agregar una categoría"), { target: { value: "Choferes" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    await waitFor(() => expect(api.crear).toHaveBeenCalledWith({ dirigido_a: "persona", nombre: "Choferes", investiga: "produccion" }));
  });
});
