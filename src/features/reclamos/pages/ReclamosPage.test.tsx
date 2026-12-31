import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReclamoLista } from "../reclamos.types";

let permiso = true;
let resultados: Partial<ReclamoLista>[] = [];
const consultas = vi.fn();
vi.mock("@/app/store/auth.store", () => ({
  useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: 2 }, hasPermission: (codigo: string) => permiso && codigo === "add_reclamo" }),
}));
vi.mock("../reclamos.hooks", () => ({
  useCategoriasReclamo: () => ({ data: [{ id: 4, dirigido_a: "producto", nombre: "Entrega", opciones: [] }] }),
  useReclamos: (params: Record<string, unknown>) => {
    if (params.page) consultas(params);
    return { data: { count: resultados.length, results: resultados }, isLoading: false, isError: false };
  },
}));
vi.mock("../components/ReclamoModal", () => ({
  default: ({ onGuardado }: { onGuardado: (reclamo: unknown) => void }) => (
    <button type="button" onClick={() => onGuardado({ id: 8, numero: "REC-00008", ejecutiva_a_cargo: { id: 2, nombre: "Juana Pérez" } })}>Simular registro</button>
  ),
}));

import ReclamosPage from "./ReclamosPage";

const Direccion = () => { const { pathname, search } = useLocation(); return <output data-testid="direccion">{pathname + search}</output>; };
const abrir = (ruta = "/reclamos") => render(<MemoryRouter initialEntries={[ruta]}><ReclamosPage /><Direccion /></MemoryRouter>);
const direccion = () => decodeURIComponent(screen.getByTestId("direccion").textContent ?? "");
const ultima = () => consultas.mock.lastCall?.[0];

describe("ReclamosPage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    permiso = true;
    consultas.mockClear();
    resultados = [{
      id: 3, numero: "REC-00003", cuenta_comercial: 1, cliente_nombre: "El Ceibo", ejecutiva_a_cargo: null, pedido: null, pedido_numero: null,
      producto_nombre: null, motivo_label: "Entrega", prioridad: "urgente", estado: "registrado", estado_label: "Registrado", fecha_reclamo: "2026-12-20",
      turno: { paso: "iniciar", usuario: null, persona: "Cualquier ejecutiva comercial" },
    }];
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("abre en lo que tiene por atender la ejecutiva", () => {
    abrir();
    expect(ultima()).toMatchObject({ por_atender: "true", page: 1 });
    expect(screen.getByText("Sin asignar")).toBeTruthy();
    expect(screen.getByText("20/12/2026", { exact: false })).toBeTruthy();
  });

  it("dice a quién le toca y qué debe hacer", () => {
    const [uno] = resultados;
    resultados = [
      { ...uno, turno: { paso: "proponer", usuario: 2, persona: "Juana Pérez" } },
      { ...uno, id: 4, turno: { paso: "investigar", usuario: 3, persona: "Carlos Rojas" }, investigador_nombre: "Carlos Rojas" },
      { ...uno, id: 5, turno: null },
    ];
    abrir();
    expect(screen.getByText("Ti").parentElement?.textContent).toBe("TiProponer una solución");
    expect(screen.getByText("Carlos Rojas").parentElement?.textContent).toBe("Carlos RojasInvestigar qué pasó");
    expect(screen.getByText("Terminado")).toBeTruthy();
  });

  it("quien no registra reclamos solo consulta", () => {
    permiso = false;
    abrir();
    expect(screen.queryByRole("button", { name: "Registrar reclamo" })).toBeNull();
    expect(ultima()).toMatchObject({ terminados: "false" });
  });

  it("los filtros quedan en la dirección y vuelven a la primera página", () => {
    abrir("/reclamos?ver=terminados&pagina=3&cliente=1");
    expect(ultima()).toMatchObject({ terminados: "true", page: 3, cuenta_comercial: "1" });
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "4" } });
    expect(direccion()).toBe("/reclamos?ver=terminados&cliente=1&categoria=4");
    expect(ultima()).toMatchObject({ categoria: "4", page: 1 });
  });

  it("busca al dejar de escribir, y en todos los grupos", () => {
    abrir();
    consultas.mockClear();
    const campo = screen.getByLabelText(/^Buscar número/);
    fireEvent.change(campo, { target: { value: "cei" } });
    fireEvent.change(campo, { target: { value: "ceibo" } });
    expect(consultas.mock.calls.some(([params]) => "search" in params)).toBe(false);
    act(() => { vi.advanceTimersByTime(300); });
    expect(ultima()).toMatchObject({ search: "ceibo" });
    expect(ultima()).not.toHaveProperty("por_atender");
    fireEvent.click(screen.getByRole("button", { name: /En proceso/ }));
    expect(direccion()).toBe("/reclamos?ver=en_proceso");
    expect(campo).toHaveProperty("value", "");
  });

  it("al registrar informa quién queda a cargo y lleva al reclamo", () => {
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Registrar reclamo" }));
    fireEvent.click(screen.getByText("Simular registro"));
    expect(screen.getByText("Queda a cargo de Juana Pérez.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver reclamo" }));
    expect(direccion()).toBe("/reclamos/8");
  });
});
