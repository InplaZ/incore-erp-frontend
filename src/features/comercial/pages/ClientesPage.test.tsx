import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CuentaComercial } from "../comercial.types";

const desactivar = vi.fn();
let usuarioId = 2;

const cuenta = (id: number, datos: Partial<CuentaComercial>) => ({
  id, ejecutivo_asignado: 2, ejecutivo_nombre: "Maria Lopez", puede_editar: true, tipo_persona: "juridica",
  razon_social: "", nombre_comercial: "", alias: "", nombres: "", apellido_paterno: "", apellido_materno: "",
  etapa_crm: "cliente", codigo_cliente: null, documento_identidad: "nit", numero_documento: "", telefono: "", correo: "",
  direccion: "", estado: "prospecto", created_at: `2026-12-0${id}T10:00:00Z`, contacto_principal: null, contactos: [],
  contactos_count: 0, ubicacion_principal: null, ubicaciones_count: 0, ...datos,
}) as CuentaComercial;

const cuentas = [
  cuenta(1, { razon_social: "Panadería Victoria" }),
  cuenta(2, { razon_social: "El Ceibo", etapa_crm: "lead" }),
  cuenta(3, { razon_social: "Molinos Andinos", ejecutivo_asignado: 3, ejecutivo_nombre: "Juan Perez", puede_editar: false }),
  cuenta(4, { razon_social: "Rosa Mamani", ejecutivo_asignado: null, ejecutivo_nombre: null }),
  cuenta(5, { razon_social: "Frutas del Valle", estado: "inactivo" }),
];

vi.mock("../comercial.hooks", () => ({
  useCuentasComerciales: () => ({ data: cuentas, isLoading: false, isError: false }),
  useEjecutivosComerciales: () => ({ data: [{ id: 2 }, { id: 3 }], isLoading: false }),
  useDesactivarCuentaComercial: () => ({ mutateAsync: desactivar, isPending: false }),
  useActivarCuentaComercial: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("../components/NuevaCuentaComercialWizard", () => ({ default: () => null }));
vi.mock("@/app/store/auth.store", () => ({
  useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: usuarioId } }),
}));

import ClientesPage from "./ClientesPage";

const abrir = () => render(<MemoryRouter><ClientesPage /></MemoryRouter>);
const nombres = () => screen.queryAllByRole("link").map((enlace) => enlace.textContent);
const vista = (nombre: RegExp) => fireEvent.click(within(screen.getByRole("group", { name: "Vista de clientes" })).getByRole("button", { name: nombre }));
const etapa = (nombre: RegExp) => within(screen.getByRole("group", { name: "Filtrar por etapa" })).getByRole("button", { name: nombre });
const buscar = (texto: string) => fireEvent.change(screen.getByLabelText("Buscar cliente"), { target: { value: texto } });

describe("Lista de clientes", () => {
  beforeEach(() => { usuarioId = 2; desactivar.mockReset(); });
  afterEach(cleanup);

  it("la ejecutiva empieza en sus clientes activos y cambia de vista", () => {
    abrir();
    expect(nombres()).toEqual(["El Ceibo", "Panadería Victoria"]);
    vista(/Todos/);
    expect(nombres()).toHaveLength(4);
    vista(/Sin asignar/);
    expect(nombres()).toEqual(["Rosa Mamani"]);
    vista(/Inactivos/);
    expect(nombres()).toEqual(["Frutas del Valle"]);
  });

  it("quien no es ejecutivo comercial empieza en Todos", () => {
    usuarioId = 9;
    abrir();
    expect(nombres()).toHaveLength(4);
    expect(screen.queryByRole("button", { name: /Mis clientes/ })).toBeNull();
  });

  it("elegir una etapa filtra sin cambiar los totales", () => {
    abrir();
    fireEvent.click(etapa(/^Interesado/));
    expect(nombres()).toEqual(["El Ceibo"]);
    expect(within(etapa(/^Ya compró/)).getByText("1")).toBeTruthy();
    fireEvent.click(etapa(/^Interesado/));
    expect(nombres()).toHaveLength(2);
  });

  it("busca sin tildes y avisa si el cliente está en otra vista", () => {
    abrir();
    buscar("panaderia");
    expect(nombres()).toEqual(["Panadería Victoria"]);
    buscar("molinos");
    expect(nombres()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Ver 1 coincidencia en Todos" }));
    expect(nombres()).toEqual(["Molinos Andinos"]);
  });

  it("solo ofrece desactivar a quien gestiona al cliente", async () => {
    desactivar.mockResolvedValue({});
    abrir();
    vista(/Todos/);
    expect(screen.queryByRole("button", { name: "Más acciones para Molinos Andinos" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Más acciones para El Ceibo" }));
    fireEvent.click(screen.getByRole("button", { name: "Desactivar cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Desactivar" }));
    await waitFor(() => expect(screen.getByText("Cliente desactivado")).toBeTruthy());
    expect(desactivar).toHaveBeenCalledWith(2);
  });
});
