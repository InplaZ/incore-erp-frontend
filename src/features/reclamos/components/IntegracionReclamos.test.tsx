import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/app/errors/app-error";

import type { Reclamo } from "../reclamos.types";

const api = vi.hoisted(() => ({ list: vi.fn(), accion: vi.fn() }));
let permiso = true;
vi.mock("../reclamos.api", () => ({ reclamosApi: api }));
vi.mock("@/app/store/auth.store", () => ({ useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: 3 }, hasPermission: () => permiso }) }));
vi.mock("./ReclamoModal", () => ({
  default: ({ clienteInicial, onGuardado }: { clienteInicial: number; onGuardado: (reclamo: unknown) => void }) => <button type="button" onClick={() => onGuardado({ id: 8, numero: "REC-00008" })}>Guardar del cliente {clienteInicial}</button>,
}));

import AgendaReclamo from "./AgendaReclamo";
import ReclamosCliente from "./ReclamosCliente";
import VerificacionReclamo from "./VerificacionReclamo";

const mostrar = (elemento: ReactElement) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{elemento}</MemoryRouter></QueryClientProvider>);
const reclamo = (datos: Partial<Reclamo>) => ({ id: 9, numero: "REC-00009", cliente_nombre: "El Ceibo", ciclo: 1, estado: "en_solucion", soluciones: [], actividades: [], acciones_permitidas: ["agendar"], ...datos }) as unknown as Reclamo;

beforeEach(() => { permiso = true; api.list.mockReset(); api.accion.mockReset().mockResolvedValue({ id: 9 }); });
afterEach(cleanup);

describe("ReclamosCliente", () => {
  it("muestra los abiertos y registra otro para ese cliente", async () => {
    api.list.mockResolvedValue({ count: 4, results: [{ id: 3, numero: "REC-00003", motivo_label: "Entrega", estado_label: "Registrado" }] });
    mostrar(<ReclamosCliente clienteId={7} />);
    expect(await screen.findByText("4 reclamos abiertos")).toBeTruthy();
    expect(api.list).toHaveBeenCalledWith({ cuenta_comercial: 7, terminados: "false", page_size: 3 });
    expect(screen.getByRole("link", { name: "Ver todos" }).getAttribute("href")).toBe("/reclamos?ver=en_proceso&cliente=7");
    fireEvent.click(screen.getByRole("button", { name: "Registrar reclamo" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar del cliente 7" }));
    expect(screen.getByText("REC-00008 registrado")).toBeTruthy();
  });

  it("sin permiso no ofrece registrar", async () => {
    permiso = false;
    api.list.mockResolvedValue({ count: 0, results: [] });
    mostrar(<ReclamosCliente clienteId={7} />);
    expect(await screen.findByText("Sin reclamos abiertos")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registrar reclamo" })).toBeNull();
  });
});

describe("AgendaReclamo", () => {
  it("agenda y conserva lo escrito si falla", async () => {
    const onListo = vi.fn();
    mostrar(<AgendaReclamo reclamo={reclamo({})} onListo={onListo} />);
    fireEvent.click(screen.getByRole("button", { name: "Agendar" }));
    fireEvent.change(screen.getByLabelText("¿Qué hay que hacer?"), { target: { value: " Pedir fotos " } });
    fireEvent.change(screen.getByLabelText("¿Qué día?"), { target: { value: "2099-01-01" } });
    fireEvent.change(screen.getByLabelText(/^¿A qué hora/), { target: { value: "10:00" } });
    api.accion.mockRejectedValueOnce(new AppError("UNKNOWN_ERROR", "x", { details: { fecha_programada: ["Fecha pasada."] } }));
    const enviar = screen.getAllByRole("button", { name: "Agendar" }).at(-1)!;
    fireEvent.click(enviar);
    expect(await screen.findByText("Fecha pasada.")).toBeTruthy();
    fireEvent.click(enviar);
    await waitFor(() => expect(onListo).toHaveBeenCalled());
    expect(api.accion).toHaveBeenLastCalledWith(9, "agendar", { tipo: "llamada", descripcion: "Pedir fotos", fecha_programada: new Date("2099-01-01T10:00").toISOString() });
  });

  it("a quien solo consulta le muestra lo agendado", () => {
    mostrar(<AgendaReclamo onListo={vi.fn()} reclamo={reclamo({ acciones_permitidas: [], actividades: [{ id: 1, tipo: "llamada", descripcion: "REC-00009: Pedir fotos", fecha_programada: "2026-12-29T14:00:00Z", estado: "pendiente", estado_label: "Pendiente", resultado: "" }] })} />);
    expect(screen.getByText("Pedir fotos")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Agendar" })).toBeNull();
  });
});

it("la ejecutiva involucrada ve que falta el cierre de Gerencia", () => {
  mostrar(<VerificacionReclamo onListo={vi.fn()} reclamo={reclamo({
    estado: "en_verificacion", decide_gerencia: true, acciones_permitidas: ["registrar_respuesta"], verificacion: null,
    soluciones: [{ id: 1, ciclo: 1, estado: "ejecutada", conformidad: "conforme", conformidad_label: "Conforme", conformidad_fecha: null, conformidad_medio: "", conformidad_detalle: "" }] as unknown as Reclamo["soluciones"],
  })} />);
  expect(screen.getByRole("status").textContent).toContain("Falta que Gerencia lo cierre");
  expect(screen.queryByRole("button", { name: "Cerrar reclamo" })).toBeNull();
});
