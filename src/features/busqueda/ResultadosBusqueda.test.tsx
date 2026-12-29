import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/api.config";
import ResultadosBusqueda from "./ResultadosBusqueda";

vi.mock("@/api/api.config", () => ({ api: { get: vi.fn() } }));
const get = vi.mocked(api.get);
const VACIO = { clientes: [], ofertas: [], pedidos: [], productos: [] };
const onElegir = vi.fn();

function Pantalla() {
  const [texto, setTexto] = useState("");
  const { pathname, search } = useLocation();
  return <>
    <input aria-label="Buscar" value={texto} onChange={(event) => setTexto(event.target.value)} />
    <ResultadosBusqueda texto={texto} onElegir={onElegir} paginas={[
      { id: "agenda", label: "Mi agenda", href: "/agenda" }, { id: "plan", label: "Anotar producción", href: "/produccion/registro" },
    ]} />
    <output>{pathname + search}</output>
  </>;
}

const abrir = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><Pantalla /></MemoryRouter>
  </QueryClientProvider>,
);

describe("ResultadosBusqueda", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockResolvedValue({
      ...VACIO,
      clientes: [{ id: 7, nombre: "Toyo", documento: "123", ejecutivo: "" }],
      ofertas: [{ id: 3, solicitud: 250, version: 9, numero: "OF-00250", cliente: "Toyo", estado: "Rechazada", moneda: "BOB", total: "1929.92" }],
    });
  });

  it("con las flechas y Enter abre la oferta", async () => {
    const user = userEvent.setup();
    abrir();
    await user.type(screen.getByLabelText("Buscar"), "toyo");
    expect(await screen.findByRole("link", { name: /OF-00250.*Rechazada/ })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1); // una consulta, no una por letra
    await user.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByText("/requerimientos/250?version=9")).toBeInTheDocument();
    expect(onElegir).toHaveBeenCalledTimes(1);
  });

  it("encuentra una pantalla del menú sin tildes, aunque falle el servidor", async () => {
    get.mockRejectedValue(new Error("sin conexión"));
    const user = userEvent.setup();
    abrir();
    await user.type(screen.getByLabelText("Buscar"), "produccion");
    expect(screen.getByRole("link", { name: "Anotar producción" })).toHaveAttribute("href", "/produccion/registro");
    expect(await screen.findByText(/No se pudo buscar/)).toBeInTheDocument();
  });

  it("avisa cuando no encuentra nada y no consulta con una sola letra", async () => {
    get.mockResolvedValue(VACIO);
    const user = userEvent.setup();
    abrir();
    await user.type(screen.getByLabelText("Buscar"), "z");
    expect(screen.getByText(/Escribe el nombre de un cliente/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Buscar"), "zz");
    expect(await screen.findByText("No se encontró nada con «zzz».")).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });
});
