import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const crear = vi.fn();
const actualizar = vi.fn();
const cliente = (id: number, nombre: string, datos = {}) => ({
  id, tipo_persona: "juridica", nombre_comercial: nombre, razon_social: nombre, alias: "", numero_documento: "", documento_identidad: "nit",
  codigo_cliente: null, contactos: [], puede_editar: true, estado: "prospecto", created_at: "2026-12-01T10:00:00Z", ...datos,
});
const oferta = (id: number, datos = {}) => ({
  id, solicitud: id + 100, numero: `OF-${id}`, cuenta_comercial: 1, turno: "ejecutiva", situacion: "por_enviar", desde: "2026-12-20T10:00:00Z", vence: null,
  version: { id: id * 10, numero: 1 }, ...datos,
});
vi.mock("../../comercial.hooks", () => ({
  useCuentasComerciales: () => ({
    data: [cliente(1, "Panadería Victoria", { numero_documento: "1020304050" }), cliente(2, "El Ceibo"), cliente(3, "De otra ejecutiva", { puede_editar: false })],
    isLoading: false,
  }),
  useNegociaciones: () => ({ data: [oferta(4), oferta(5, { turno: "terminada", situacion: "aceptada", descripcion: "Bolsa negra", pedido: { id: 92, numero: "PED-92" } }), oferta(7, { turno: "terminada", situacion: "terminada" }), oferta(6, { cuenta_comercial: 2 })] }),
  useSolicitudComercial: () => ({ data: undefined, isLoading: false }),
  useCreateActividadComercial: () => ({ mutateAsync: crear, isPending: false }),
  useUpdateActividadComercial: () => ({ mutateAsync: actualizar, isPending: false }),
}));

import NuevaActividadModal from "./NuevaActividadModal";

const abrir = (props = {}) => render(<MemoryRouter><NuevaActividadModal open onClose={vi.fn()} {...props} /></MemoryRouter>);
const boton = (name: string | RegExp) => screen.getByRole("button", { name });
const buscador = () => screen.getByLabelText("Cliente") as HTMLInputElement;
const completar = () => {
  fireEvent.change(screen.getByLabelText("¿Qué hay que hacer?"), { target: { value: "Presentar la empresa" } });
  fireEvent.change(screen.getByLabelText("¿Qué día?"), { target: { value: "2099-01-05" } });
  // Sin elegir la hora todavía no se puede agendar.
  expect((boton("Agendar") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("¿A qué hora?"), { target: { value: "15:00" } });
};

describe("Agendar seguimiento", () => {
  beforeEach(() => { crear.mockReset().mockResolvedValue({}); actualizar.mockReset().mockResolvedValue({}); });
  afterEach(cleanup);

  it("busca al cliente sin tildes o por documento y solo ofrece los que uno gestiona", () => {
    abrir();
    fireEvent.focus(buscador());
    expect(screen.getAllByRole("option")).toHaveLength(2);
    fireEvent.change(buscador(), { target: { value: "panaderia" } });
    expect(screen.getAllByRole("option")).toHaveLength(1);
    fireEvent.change(buscador(), { target: { value: "102030" } });
    fireEvent.keyDown(buscador(), { key: "Enter" });
    expect(buscador().value).toBe("Panadería Victoria");
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.change(buscador(), { target: { value: "zzz" } });
    expect(screen.getByText("No se encontraron clientes.")).toBeTruthy();
  });

  it("une la actividad a la oferta abierta que se elige", async () => {
    abrir({ cuentaComercialInicial: 1 });
    expect(Array.from((screen.getByLabelText(/^¿Es por un pedido u oferta/) as HTMLSelectElement).options).map((item) => item.text)).toEqual(["No, es sobre el cliente en general", "PED-92 · Bolsa negra", "OF-4 · Falta enviar la oferta"]);
    fireEvent.change(screen.getByLabelText(/^¿Es por un pedido u oferta/), { target: { value: "4" } });
    fireEvent.click(boton("Visita"));
    completar();
    fireEvent.click(boton("Agendar"));
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0]).toMatchObject({
      cuenta_comercial: 1, tipo: "visita", estado: "pendiente", solicitud_comercial: 104, cotizacion_version: 40, cotizaciones_relacionadas: [4],
    });
  });

  it("agenda el seguimiento de un pedido", async () => {
    abrir({ cuentaComercialInicial: 1, ofertaInicial: 5 });
    expect((screen.getByLabelText(/^¿Es por un pedido u oferta/) as HTMLSelectElement).value).toBe("5");
    completar();
    fireEvent.click(boton("Agendar"));
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0]).toMatchObject({ solicitud_comercial: 105, cotizacion_version: 50, cotizaciones_relacionadas: [5] });
  });

  it("al cambiar de cliente olvida la oferta elegida", async () => {
    abrir();
    fireEvent.change(buscador(), { target: { value: "victoria" } });
    fireEvent.click(screen.getByRole("option"));
    fireEvent.change(screen.getByLabelText(/^¿Es por un pedido u oferta/), { target: { value: "4" } });
    fireEvent.change(buscador(), { target: { value: "ceibo" } });
    fireEvent.click(screen.getByRole("option"));
    completar();
    fireEvent.click(boton("Agendar"));
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0]).toMatchObject({ cuenta_comercial: 2, solicitud_comercial: null, cotizaciones_relacionadas: [] });
  });

  it("lo que ya se hizo se registra desde el enlace", () => {
    abrir({ cuentaComercialInicial: 1 });
    expect(screen.queryByRole("button", { name: "Seguimiento" })).toBeNull();
    fireEvent.click(boton("Regístrala"));
    expect(screen.getByRole("dialog", { name: "Registrar seguimiento" })).toBeTruthy();
    expect(screen.getByText("¿Cómo te fue?")).toBeTruthy();
  });

  it("editar sin tocar la oferta la conserva", async () => {
    abrir({ actividad: {
      id: 9, cuenta_comercial: 1, solicitud_comercial: 104, cotizacion_version: 39, cotizaciones_relacionadas: [4], tipo: "seguimiento", descripcion: "Revisar",
      fecha_programada: "2027-01-05T10:00:00Z", estado: "pendiente", resultado: null, observaciones_privadas: "",
    } });
    // El cliente se ve, pero no se puede quitar ni cambiar.
    expect(screen.getByText("Panadería Victoria")).toBeTruthy();
    expect(screen.queryByLabelText("Cliente")).toBeNull();
    fireEvent.click(boton("Guardar cambios"));
    await waitFor(() => expect(actualizar).toHaveBeenCalledOnce());
    expect(actualizar.mock.calls[0][0].data).not.toHaveProperty("solicitud_comercial");
    expect(actualizar.mock.calls[0][0].data.tipo).toBe("seguimiento");
  });
});
