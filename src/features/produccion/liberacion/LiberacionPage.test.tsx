import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { FaltaParaOficial, LiberacionListado, OrdenLiberacion } from "./liberacion.types";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/api.config", () => ({ api }));

import LiberacionPage from "./LiberacionPage";

const ORDENES = "/produccion/ordenes-produccion/";
const falta = (extra: Partial<FaltaParaOficial> = {}): FaltaParaOficial => ({ oficial: false, homologar: [], aprobar: [], sin_orden: [], ...extra });
const orden = (id: number, extra: Partial<OrdenLiberacion> = {}, homologacion: Partial<NonNullable<OrdenLiberacion["homologacion"]>> = {}): OrdenLiberacion => ({
  orden_produccion: { id, numero: `OT-${id}`, estado: "planificada" },
  pedido: { id: 2, numero: "PED-2", cliente: "Cliente Andino", fecha_entrega: "2027-01-11T00:00:00Z" },
  producto: { detalle_id: 3, nombre: "Bolsa", medida: "40.00×60.50", material: "pebd", unidad: "bolsa" },
  objetivo: "10000.00", kg_objetivo: "200.00", ruta: ["Extrusión", "Confección"], lote: "L-1", observaciones: "",
  ficha: [{ campo: "Micraje", valor: "50.00" }, { campo: "Pestaña", valor: "sin_pestana" }], paso: "homologar", paso_label: "Por homologar",
  revision: { estado: "aceptada", usuario: "Eva", fecha: "2026-12-22T12:00:00Z", observaciones: "", motivo_reenvio: "" },
  cambios: { modificados: [], completados: [], correcciones: [] },
  falta_para_oficial: falta({ homologar: [{ producto: 9, nombre: "Bolsa" }] }),
  homologacion: {
    producto: { id: 9, codigo: "BLS-1", nombre: "Bolsa" }, estado: "pendiente", numero: "", usuario: "", fecha: null,
    observaciones: "", impreso: false, imagen: null, ...homologacion,
  },
  ...extra,
});
const otra = { producto: { id: 10, codigo: "BLS-2", nombre: "Bobina" } };

let ordenes: OrdenLiberacion[];
let usados: Record<string, string>;

function abrir(lista: OrdenLiberacion[], permisos: Partial<LiberacionListado> = {}, url = "/produccion/liberacion?id=5") {
  ordenes = lista;
  api.get.mockImplementation((ruta: string, opciones?: { params: { numero: string } }) => Promise.resolve(
    ruta.endsWith("/numero/") ? { numero: opciones!.params.numero, usado_por: usados[opciones!.params.numero] ?? null }
      : { puede_homologar: true, ultimo_numero: "2931", ...permisos, ordenes },
  ));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><LiberacionPage /></MemoryRouter></QueryClientProvider>);
  return userEvent.setup();
}

describe("LiberacionPage", () => {
  beforeEach(() => {
    usados = {};
    api.get.mockReset();
    api.post.mockReset().mockResolvedValue({ exito: true, mensaje: "Hecho.", pedidos_oficiales: [] });
  });

  it("junta las órdenes de un producto y muestra su ficha, quién aprobó y qué cambió Producción", async () => {
    const cambio = { area: "Extrusión", campo: "Micraje", anterior: "50", nuevo: "60", motivo: "" };
    abrir([orden(5, { cambios: { modificados: [cambio], completados: [], correcciones: [] } }), orden(6)]);
    const lista = await screen.findByRole("region", { name: "Productos" });
    expect(within(lista).getAllByRole("button", { name: /Bolsa/ })).toHaveLength(1);
    expect(within(lista).getByRole("button", { name: /OT-5 y OT-6 · Cliente Andino/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText(/Aprobó Eva/)).toHaveLength(2);
    expect(screen.getByText(/Extrusión · Micraje: 50 →/)).toHaveTextContent("60");
    expect(screen.getByText("40 × 60,5")).toBeInTheDocument();
    expect(screen.getByText("Sin pestaña")).toBeInTheDocument();
  });

  it("dice qué le falta a cada pedido para ser Oficial", async () => {
    abrir([
      orden(5),
      orden(6, { pedido: { id: 3, numero: "PED-3", cliente: "Otro", fecha_entrega: null }, falta_para_oficial: falta({
        homologar: [{ producto: 9, nombre: "Bolsa" }, { producto: 10, nombre: "Bobina" }], aprobar: ["OT-8"],
      }) }),
    ]);
    expect(await screen.findByText("Al homologar, PED-2 pasa a Oficial.")).toBeInTheDocument();
    expect(screen.getByText("Para que PED-3 sea Oficial también falta homologar Bobina y que la ejecutiva apruebe OT-8.")).toBeInTheDocument();
  });

  it("homologa confirmando el número y sigue con el siguiente producto", async () => {
    const user = abrir([orden(5), orden(6), orden(7, {}, otra)], {}, "/produccion/liberacion");
    expect(await screen.findByText("El último que se puso es 2931.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Homologar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe el número");
    await user.type(screen.getByLabelText("N.º de homologación"), " 2932 ");
    expect(await screen.findByText("Está libre.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Homologar" }));
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText("No se puede deshacer.")).toBeInTheDocument();
    expect(screen.getByText("OT-5 y OT-6")).toBeInTheDocument();

    api.post.mockImplementation(() => {
      const hecho = { estado: "homologado" as const, numero: "2932", usuario: "Ana" };
      ordenes = [orden(5, { falta_para_oficial: falta({ oficial: true }) }, hecho), orden(6, { falta_para_oficial: falta({ oficial: true }) }, hecho), orden(7, {}, otra)];
      return Promise.resolve({ exito: true, mensaje: "", pedidos_oficiales: ["PED-2"] });
    });
    await user.click(screen.getByRole("button", { name: "Sí, homologar" }));
    expect(api.post).toHaveBeenCalledWith(`${ORDENES}5/homologar/`, { decision: "homologar", numero: "2932", observaciones: "" });
    expect(await screen.findByText("Homologado con el N.º 2932. PED-2 ya es Oficial.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Seguir con Bobina" }));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Bobina");
    expect(screen.getByLabelText("N.º de homologación")).toHaveValue("");
  });

  it("no deja usar un número que ya es de otro producto", async () => {
    usados = { "2874": "Bolsa 40×60" };
    const user = abrir([orden(5)]);
    await user.type(await screen.findByLabelText("N.º de homologación"), "2874");
    expect(await screen.findByText("El 2874 ya es de Bolsa 40×60. Usa otro.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Homologar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("ya está usado");
  });

  it("muestra el error del servidor al confirmar", async () => {
    api.post.mockRejectedValue({ details: { exito: false, mensaje: "El número de homologación 1 ya pertenece a otro producto." } });
    const user = abrir([orden(5)]);
    await user.type(await screen.findByLabelText("N.º de homologación"), "1");
    await user.click(screen.getByRole("button", { name: "Homologar" }));
    await user.click(screen.getByRole("button", { name: "Sí, homologar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ya pertenece a otro producto");
    expect(screen.queryByText(/Homologado con el/)).toBeNull();
  });

  it("rechaza solo con motivo", async () => {
    const user = abrir([orden(5)]);
    await user.click(await screen.findByRole("button", { name: "Rechazar" }));
    await user.click(screen.getByRole("button", { name: "Rechazar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe por qué");
    await user.type(screen.getByLabelText("¿Por qué no se puede homologar?"), "Falta arte");
    await user.click(screen.getByRole("button", { name: "Rechazar" }));
    expect(api.post).toHaveBeenCalledWith(`${ORDENES}5/homologar/`, { decision: "rechazar", observaciones: "Falta arte" });
  });

  it("avisa si a un producto impreso le falta el arte y muestra el que tiene", async () => {
    const user = abrir([orden(5, {}, { impreso: true }), orden(7, {}, { ...otra, impreso: true, imagen: "http://x/arte.jpg" })]);
    expect(await screen.findAllByText("Falta cargar el arte")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: /Bobina/ }));
    expect(screen.getByRole("img", { name: "Arte de Bobina" })).toHaveAttribute("src", "http://x/arte.jpg");
    expect(screen.getByText("Arte cargado")).toBeInTheDocument();
  });

  it("sube el arte ahí mismo y se ve sin recargar", async () => {
    const user = abrir([orden(5, {}, { impreso: true })]);
    await screen.findByRole("button", { name: "Subir arte" });
    api.post.mockImplementation(() => {
      ordenes = [orden(5, {}, { impreso: true, imagen: "http://x/nuevo.jpg" })];
      return Promise.resolve({ id: 9, imagen: "http://x/nuevo.jpg" });
    });
    await user.upload(screen.getByLabelText("Arte del producto"), new File(["x"], "arte.png", { type: "image/png" }));
    expect(api.post.mock.calls[0][0]).toBe("/productos/productos/9/foto/");
    expect(await screen.findByRole("img", { name: "Arte de Bolsa" })).toHaveAttribute("src", "http://x/nuevo.jpg");
    expect(screen.getByRole("button", { name: "Cambiar arte" })).toBeInTheDocument();
  });

  it("un homologado no cambia de arte desde aquí", async () => {
    abrir([orden(5, {}, { impreso: true, estado: "homologado", numero: "1", imagen: "http://x/a.jpg" })]);
    expect(await screen.findByRole("img", { name: "Arte de Bolsa" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cambiar arte" })).toBeNull();
  });

  it("sin permiso solo consulta", async () => {
    abrir([orden(5)], { puede_homologar: false });
    expect(await screen.findByText("La homologación la registra Almacenes.")).toBeInTheDocument();
    expect(screen.queryByLabelText("N.º de homologación")).toBeNull();
  });

  it("deja los homologados en su filtro y busca por orden", async () => {
    const user = abrir([orden(5), orden(6, {}, { ...otra, estado: "homologado", numero: "2931" })], {}, "/produccion/liberacion");
    const lista = await screen.findByRole("region", { name: "Productos" });
    expect(within(lista).queryByRole("button", { name: /Bobina/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Homologados (1)" }));
    expect(within(lista).getByRole("button", { name: /Bobina.*N\.º 2931/ })).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox"), "ot-5");
    expect(within(lista).getByText("No hay productos aquí.")).toBeInTheDocument();
  });
});
