import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/app/errors/app-error";

import type { EvidenciaReclamo, Reclamo } from "../reclamos.types";

const api = vi.hoisted(() => ({ get: vi.fn(), historial: vi.fn(), anular: vi.fn(), accion: vi.fn(), retirarEvidencia: vi.fn(), agregarEvidencia: vi.fn(), descargarEvidencia: vi.fn() }));
vi.mock("../reclamos.api", () => ({ reclamosApi: api }));
vi.mock("../components/ReclamoModal", () => ({ default: () => <p>Formulario</p> }));

import { useAuthStore } from "@/app/store/auth.store";

import ReclamoDetallePage from "./ReclamoDetallePage";

const evidencia = (id: number, activo = true): EvidenciaReclamo => ({
  id, ciclo: 1, etapa: "registro", nombre_archivo: `nota-${id}.pdf`, descripcion: "", activo, creado_por: 1, creado_por_nombre: "María", created_at: "2026-12-28T12:00:00Z",
});
const reclamo = (datos: Partial<Reclamo> = {}) => ({
  id: 9, numero: "REC-00009", cuenta_comercial: 1, cliente_nombre: "El Ceibo", ejecutiva_a_cargo: { id: 2, nombre: "Juana Pérez" }, pedido: 45, pedido_numero: "PED-45",
  producto_nombre: "Bolsa negra", motivo: "calidad", motivo_label: "Calidad del producto", prioridad: "normal", estado: "registrado", estado_label: "Registrado", ciclo: 1,
  fecha_reclamo: "2026-12-20", registrado_por: 1, registrado_por_nombre: "María López", created_at: "2026-12-28T12:00:00Z", contacto: null, contacto_nombre: null,
  solicitud_comercial: null, descripcion: "El sello se abre", canal: "whatsapp", cantidad_afectada: "500.00", unidad_afectada: "bolsas", motivo_cierre: "", fecha_cierre: null,
  cerrado_por_nombre: null, en_espera: false, investigaciones: [], soluciones: [], verificacion: null, actividades: [], decide_gerencia: false, involucrados: [], requiere_gerencia: false,
  turno: { paso: "iniciar", usuario: 2, persona: "Juana Pérez" }, evidencias: [evidencia(1), evidencia(2, false)], acciones_permitidas: ["agregar_evidencia", "retirar_evidencia", "corregir", "anular"], ...datos,
}) as Reclamo;
const abrir = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}>
    <MemoryRouter initialEntries={["/reclamos/9"]}><Routes><Route path="/reclamos/:id" element={<ReclamoDetallePage />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const boton = (name: string) => screen.queryByRole("button", { name });

describe("ReclamoDetallePage", () => {
  beforeEach(() => {
    Object.values(api).forEach((funcion) => funcion.mockReset());
    api.get.mockResolvedValue(reclamo());
    api.historial.mockResolvedValue([{ id: 1, accion: "Reclamo registrado", detalle: "", fecha: "2026-12-28T12:00:00Z", usuario_nombre: "María López" }]);
  });
  afterEach(cleanup);

  it("muestra los datos, la etapa y el historial", async () => {
    abrir();
    expect(await screen.findByText("El sello se abre")).toBeTruthy();
    expect(screen.getByText("500 bolsas")).toBeTruthy();
    expect(screen.getByRole("link", { name: "PED-45" }).getAttribute("href")).toBe("/pedido?pedido=45");
    expect(screen.getByLabelText("Etapas del reclamo").querySelector("[aria-current=step]")?.textContent).toContain("Registro");
    expect(await screen.findByText("Reclamo registrado")).toBeTruthy();
  });

  it("quien no lo gestiona solo consulta", async () => {
    api.get.mockResolvedValue(reclamo({ acciones_permitidas: [] }));
    abrir();
    expect(await screen.findByText(/Solo consulta/)).toBeTruthy();
    for (const nombre of ["Más opciones", "Agregar foto o PDF", "Retirar nota-1.pdf"]) expect(boton(nombre)).toBeNull();
    expect(boton("Descargar nota-1.pdf")).toBeTruthy();
  });

  it("anular exige motivo y muestra cómo terminó", async () => {
    api.anular.mockResolvedValue(reclamo({
      estado: "anulado", turno: null, estado_label: "Anulado", motivo_cierre: "Duplicado", fecha_cierre: "2026-12-28T13:00:00Z", cerrado_por_nombre: "Juana Pérez", acciones_permitidas: [],
    }));
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Más opciones" }));
    fireEvent.click(screen.getByRole("button", { name: "Anular reclamo" }));
    expect(boton("Anular reclamo")).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("¿Por qué se anula?"), { target: { value: " Duplicado " } });
    fireEvent.click(screen.getByRole("button", { name: "Anular reclamo" }));
    expect(await screen.findByText("Duplicado")).toBeTruthy();
    expect(api.anular).toHaveBeenCalledWith(9, "Duplicado");
    expect(screen.queryByLabelText("Etapas del reclamo")).toBeNull();
    expect(boton("Más opciones")).toBeNull();
    expect(screen.queryByText(/Solo consulta/)).toBeNull();
  });

  it("dice qué sigue: a quien le toca, con su botón; a los demás, a quién se espera", async () => {
    const enSolucion: Partial<Reclamo> = {
      estado: "en_investigacion", turno: { paso: "proponer", usuario: 2, persona: "Juana Pérez" },
      investigaciones: [{ id: 1, ciclo: 1, investigador: 3, investigador_nombre: "Carlos Rojas", estado: "concluida", estado_label: "Concluida", causa: "maquina", causa_label: "Máquina", conclusion: "Sello frío", procede: true, fecha_inicio: "2026-12-28T12:00:00Z", fecha_conclusion: "2026-12-28T13:00:00Z" }],
    };
    useAuthStore.setState({ user: { id: 2 } as never });
    api.get.mockResolvedValue(reclamo({ ...enSolucion, acciones_permitidas: ["proponer_solucion"] }));
    abrir();
    const sigue = await screen.findByRole("region", { name: "Qué sigue" });
    expect(sigue.textContent).toContain("Te toca a tiProponer una solución");
    expect(within(sigue).getByRole("button", { name: "Proponer solución" })).toBeTruthy();
    expect(screen.getByText(/Procede · Causa: Máquina · Carlos Rojas/)).toBeTruthy();
    cleanup();

    useAuthStore.setState({ user: { id: 8 } as never });
    api.get.mockResolvedValue(reclamo({ ...enSolucion, turno: { paso: "investigar", usuario: 3, persona: "Carlos Rojas" }, investigaciones: [], acciones_permitidas: [] }));
    abrir();
    expect((await screen.findByRole("region", { name: "Qué sigue" })).textContent).toContain("Esperando a Carlos Rojas");
    useAuthStore.setState({ user: null });
  });

  it("en espera muestra el motivo y permite reanudar", async () => {
    api.accion.mockResolvedValue(reclamo({ estado: "en_investigacion" }));
    api.get.mockResolvedValue(reclamo({ estado: "en_investigacion", en_espera: true, espera_motivo: "Falta la muestra", espera_desde: "2026-12-28T12:00:00Z", acciones_permitidas: ["reanudar"] }));
    abrir();
    expect((await screen.findByRole("status")).textContent).toContain("Falta la muestra");
    fireEvent.click(screen.getByRole("button", { name: "Reanudar" }));
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "reanudar", {}));
  });

  it("nombra los datos que faltan sin repetir «Sin indicar» en cada uno", async () => {
    abrir();
    expect((await screen.findByText(/^Sin indicar:/)).textContent).toBe("Sin indicar: persona que reclamó.");
  });

  it("una evidencia retirada no se oculta del todo, y retirar pide confirmación", async () => {
    api.retirarEvidencia.mockResolvedValue(reclamo({ evidencias: [evidencia(1, false), evidencia(2, false)] }));
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Retirar nota-1.pdf" }));
    expect(api.retirarEvidencia).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Retirar" }));
    await waitFor(() => expect(api.retirarEvidencia).toHaveBeenCalledWith(9, 1));
    fireEvent.click(await screen.findByRole("button", { name: "Ver retiradas (2)" }));
    expect(screen.getAllByText("Retirada")).toHaveLength(2);
    expect(boton("Retirar nota-1.pdf")).toBeNull();
  });

  it("si no existe lo dice sin insistir", async () => {
    api.get.mockRejectedValue(new AppError("NOT_FOUND", "x"));
    abrir();
    expect(await screen.findByText("Este reclamo no existe.")).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("si falla la conexión permite reintentar", async () => {
    api.get.mockRejectedValue(new AppError("NETWORK_ERROR", "x"));
    abrir();
    expect(await screen.findByText("No se pudo cargar el reclamo.", {}, { timeout: 3000 })).toBeTruthy();
    api.get.mockResolvedValue(reclamo());
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("El sello se abre")).toBeTruthy();
  });
});
