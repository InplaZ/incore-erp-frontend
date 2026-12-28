import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LiberacionListado, OrdenLiberacion } from "./liberacion.types";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/api.config", () => ({ api }));

import LiberacionPage from "./LiberacionPage";

const ORDENES = "/produccion/ordenes-produccion/";
const orden = (extra: Partial<OrdenLiberacion> = {}): OrdenLiberacion => ({
  orden_produccion: { id: 5, numero: "OT-00005", estado: "planificada" },
  pedido: { id: 2, numero: "PED-2", cliente: "Cliente Andino", fecha_entrega: "2027-01-11T00:00:00Z" },
  producto: { detalle_id: 3, nombre: "Bolsa", medida: "40×60", material: "pebd", unidad: "bolsa" },
  objetivo: "10000.00", kg_objetivo: "200.00", ruta: ["Extrusión", "Confección"], lote: "L-1", observaciones: "",
  ficha: [{ campo: "Micraje", valor: "50.00" }], paso: "homologar", paso_label: "Por homologar",
  revision: { estado: "aceptada", usuario: "Eva", fecha: "2026-12-22T12:00:00Z", observaciones: "", motivo_reenvio: "" },
  cambios: { modificados: [], completados: [], correcciones: [] },
  homologacion: {
    producto: { id: 9, codigo: "BLS-1", nombre: "Bolsa" }, estado: "pendiente", numero: "", usuario: "", fecha: null,
    observaciones: "", impreso: false,
  },
  ...extra,
});

function abrir(ordenes: OrdenLiberacion[], permisos: Partial<LiberacionListado> = {}, url = "/produccion/liberacion?id=5") {
  api.get.mockResolvedValue({ puede_homologar: false, ...permisos, ordenes });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><LiberacionPage /></MemoryRouter></QueryClientProvider>);
}

describe("LiberacionPage", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset().mockResolvedValue({ exito: true, mensaje: "Hecho." });
  });

  it("muestra quién aprobó la orden y lo que cambió Producción", async () => {
    const cambio = { area: "Extrusión", campo: "Micraje", anterior: "50", nuevo: "60", motivo: "" };
    abrir([orden({ cambios: { modificados: [cambio], completados: [], correcciones: [] } })]);
    expect(await screen.findByText(/Orden aprobada por Eva/)).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Extrusión · Micraje: 50 → 60");
  });

  it("Almacenes homologa con número y ve el error del backend", async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue({ details: { exito: false, mensaje: "El número de homologación PT-1 ya pertenece a otro producto." } });
    abrir([orden()], { puede_homologar: true });
    const boton = await screen.findByRole("button", { name: "Homologar" });
    expect(boton).toBeDisabled();
    await user.type(screen.getByLabelText("N.º de homologación"), " PT-1 ");
    await user.click(boton);
    expect(api.post).toHaveBeenCalledWith(`${ORDENES}5/homologar/`, { decision: "homologar", numero: "PT-1", observaciones: "" });
    expect(await screen.findByRole("alert")).toHaveTextContent("ya pertenece a otro producto");
  });

  it("sin permiso solo consulta", async () => {
    abrir([orden()]);
    expect(await screen.findByText("La registra Almacenes.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Homologar" })).toBeNull();
  });

  it("oculta los homologados por defecto y las muestra con su filtro", async () => {
    const user = userEvent.setup();
    const lista = orden({ orden_produccion: { id: 6, numero: "OT-00006", estado: "planificada" }, paso: "lista", paso_label: "Homologado" });
    abrir([orden(), lista], {}, "/produccion/liberacion");
    const tabla = await screen.findByRole("table");
    expect(within(tabla).queryByText("OT-00006")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Homologados (1)" }));
    expect(within(tabla).getByText("OT-00006")).toBeInTheDocument();
    expect(within(tabla).queryByText("OT-00005")).not.toBeInTheDocument();
  });
});
