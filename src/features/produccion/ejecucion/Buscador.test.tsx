import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";

import { Header } from "@/components/navigation/Header";
import { ThemeProvider } from "@/theme/theme.provider";
import { Buscador } from "./Buscador";

vi.mock("@/api/api.config", () => ({ api: { get: vi.fn(async () => ({ clientes: [], ofertas: [], pedidos: [], productos: [] })) } }));
vi.mock("./ejecucion.api", () => ({ ejecucionApi: { listar: vi.fn(async () => ({ ids: [1, 2].map(n => ({
  orden_produccion: { id: n, numero: `OT-0000${n}` }, pedido: { numero: `PED-${n}`, cliente: n === 1 ? "Andina" : "Sur" }, producto: { nombre: "Bolsa" }, operaciones: [],
})) })) } }));

const Ruta = () => { const l = useLocation(); return <output>{l.pathname + l.search}</output>; };

it("busca trabajos y pantallas, y Enter abre el primero", async () => {
  const user = userEvent.setup();
  const pantallas = [{ id: "wip", label: "WIP", href: "/produccion/wip" }];
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ThemeProvider><Header search renderSearch={(texto, cerrar) => <Buscador texto={texto} paginas={pantallas} onElegir={cerrar} />} /></ThemeProvider>
        <Ruta />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await user.keyboard("{Control>}k{/Control}");
  await user.type(screen.getByRole("searchbox"), "nada");
  expect(await screen.findByText("No se encontró nada con «nada».")).toBeInTheDocument();
  await user.clear(screen.getByRole("searchbox"));
  await user.type(screen.getByRole("searchbox"), "wip");
  expect(screen.getByRole("link", { name: "WIP" })).toBeInTheDocument();
  await user.clear(screen.getByRole("searchbox"));
  await user.type(screen.getByRole("searchbox"), "sur");
  expect(await screen.findByRole("link", { name: /OT-00002/ })).toBeInTheDocument();
  expect(await screen.findByText("1 resultados")).toBeInTheDocument();
  await user.keyboard("{Enter}");
  expect(await screen.findByText("/produccion/ejecucion?id=2")).toBeInTheDocument();
  expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
});
