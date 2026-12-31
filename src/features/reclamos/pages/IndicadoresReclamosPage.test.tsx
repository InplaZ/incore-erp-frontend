import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { periodos } from "../reclamos.model";
import type { IndicadoresReclamos } from "../reclamos.types";

const consulta = vi.fn();
let datos: IndicadoresReclamos;
vi.mock("../reclamos.hooks", () => ({ useIndicadoresReclamos: (params: unknown) => { consulta(params); return { data: datos, isLoading: false, isError: false }; } }));

import IndicadoresReclamosPage from "./IndicadoresReclamosPage";

const abrir = (ruta = "/reclamos/indicadores") => render(<MemoryRouter initialEntries={[ruta]}><IndicadoresReclamosPage /></MemoryRouter>);

describe("IndicadoresReclamosPage", () => {
  beforeEach(() => {
    consulta.mockReset();
    datos = {
      total: 4, abiertos: 2, cerrados: 1, no_procede: 1, anulados: 1, dias_promedio: 5.5, dias_mediana: 3, reaperturas: { reabiertos: 1, no_conformes: 2, reclamos: 1 },
      motivos: [{ clave: "calidad", nombre: "Calidad del producto", total: 3 }, { clave: "entrega", nombre: "Entrega", total: 1 }], opciones: [{ clave: "Entrega: Llegó tarde", nombre: "Entrega: Llegó tarde", total: 1 }], sin_opcion: 3, dirigidos: [{ clave: "producto", nombre: "Producto", total: 1 }], causas: [], sin_causa: 4, productos: [], sin_producto: 4,
      clientes: [{ clave: 7, nombre: "El Ceibo", total: 4 }], conformidad: [],
    };
  });
  afterEach(cleanup);

  it("muestra las cifras y su porcentaje", () => {
    abrir();
    expect(screen.getByText("Sin contar 1 anulado")).toBeTruthy();
    expect(screen.getByText("1 tras el cierre · 2 por cliente no conforme")).toBeTruthy();
    expect(screen.getByText("Calidad del producto").closest("li")?.textContent).toContain("3 (75 %)");
    expect(screen.getByText("Contra un producto: 1")).toBeTruthy();
    expect(screen.getByText("Entrega: Llegó tarde").closest("li")?.textContent).toContain("1 (100 %)");
    expect(screen.getByText("3 reclamos no tienen el motivo detallado.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "El Ceibo" }).getAttribute("href")).toBe("/clientes/7");
    expect(screen.getByText("Todavía no se concluyó ninguna investigación.")).toBeTruthy();
  });

  it("empieza en este año y cambia de período", () => {
    abrir();
    const [mes, , año] = periodos();
    expect(consulta).toHaveBeenLastCalledWith({ desde: año.desde, hasta: año.hasta });
    fireEvent.click(screen.getByRole("button", { name: "Este mes" }));
    expect(consulta).toHaveBeenLastCalledWith({ desde: mes.desde, hasta: mes.hasta });
    fireEvent.click(screen.getByRole("button", { name: "Todo" }));
    expect(consulta).toHaveBeenLastCalledWith({});
    fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-05-01" } });
    expect(consulta).toHaveBeenLastCalledWith({ desde: "2026-05-01" });
  });

  it("sin reclamos lo dice en lugar de mostrar ceros", () => {
    datos = { ...datos, total: 0, anulados: 0 };
    abrir();
    expect(screen.getByText("No hubo reclamos en este período.")).toBeTruthy();
    expect(screen.queryByText("Por qué reclaman")).toBeNull();
  });
});

it("los períodos respetan el fin de mes y el cambio de año", () => {
  const [mes, anterior, año] = periodos(new Date(2027, 0, 15));
  expect(mes).toMatchObject({ desde: "2027-01-01", hasta: "2027-01-15" });
  expect(anterior).toMatchObject({ desde: "2026-12-01", hasta: "2026-12-31" });
  expect(año.desde).toBe("2027-01-01");
});
