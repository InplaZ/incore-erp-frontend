import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/app/errors/app-error";

import type { InvestigacionReclamo as Investigacion, Reclamo } from "../reclamos.types";

const api = vi.hoisted(() => ({ accion: vi.fn(), guardarAvance: vi.fn(), asignables: vi.fn(), personas: vi.fn() }));
vi.mock("../reclamos.api", () => ({ reclamosApi: api }));
vi.mock("@/app/store/auth.store", () => ({ useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: 3 } }) }));

import InvestigacionReclamo from "./InvestigacionReclamo";

const investigacion = (datos: Partial<Investigacion> = {}): Investigacion => ({
  id: 1, ciclo: 1, investigador: 3, investigador_nombre: "Carlos Rojas", estado: "en_curso", estado_label: "En curso", causa: "", causa_label: "",
  conclusion: "", procede: null, fecha_inicio: "2026-12-28T12:00:00Z", fecha_conclusion: null, ...datos,
});
const onListo = vi.fn();
const abrir = (datos: Partial<Reclamo>) => render(
  <QueryClientProvider client={new QueryClient()}>
    <InvestigacionReclamo onListo={onListo} reclamo={{ id: 9, numero: "REC-00009", ciclo: 1, estado: "registrado", investigaciones: [], involucrados: [], requiere_gerencia: false, en_espera: false, acciones_permitidas: [], ...datos } as unknown as Reclamo} />
  </QueryClientProvider>,
);
const boton = (name: string) => screen.queryByRole("button", { name });
const pulsar = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const cambiar = (campo: string, value: string) => fireEvent.change(screen.getByLabelText(campo), { target: { value } });
const persona = (id: number, nombre: string) => ({ id, nombre, roles: ["Jefe de Producción"] });

describe("InvestigacionReclamo", () => {
  beforeEach(() => {
    Object.values(api).forEach((funcion) => funcion.mockReset());
    onListo.mockReset();
    api.accion.mockResolvedValue({ id: 9 });
    api.guardarAvance.mockResolvedValue({ id: 9 });
    api.asignables.mockResolvedValue([persona(3, "Carlos Rojas")]);
    api.personas.mockResolvedValue([persona(3, "Carlos Rojas"), persona(4, "Eva Rios")]);
  });
  afterEach(cleanup);

  it("propone al investigador si solo hay uno", async () => {
    abrir({ estado: "registrado", acciones_permitidas: ["iniciar_investigacion"] });
    pulsar("Iniciar investigación");
    await waitFor(() => expect(screen.getByLabelText("¿Quién investiga?")).toHaveProperty("value", "3"));
    fireEvent.click(screen.getAllByRole("button", { name: "Iniciar investigación" }).at(-1)!);
    await waitFor(() => expect(onListo).toHaveBeenCalledWith("Investigación iniciada"));
    expect(api.accion).toHaveBeenCalledWith(9, "iniciar-investigacion", { investigador: 3 });
  });

  it("con un conflicto explica qué falta y no ofrece investigar", () => {
    abrir({
      estado: "en_investigacion", requiere_gerencia: true, investigaciones: [investigacion()],
      involucrados: [{ id: 5, usuario: 3, nombre: "Carlos Rojas", motivo: "Aprobó el lote" }],
    });
    expect(screen.getByRole("status").textContent).toContain("Gerencia debe asumirla o designar a otra persona");
    expect(screen.queryByLabelText("¿Qué encontraste?")).toBeNull();
    expect(boton("Retirar a Carlos Rojas")).toBeNull();
  });

  it("reasignar exige persona y motivo, y no ofrece a quien ya investiga", async () => {
    api.asignables.mockResolvedValue([persona(3, "Carlos Rojas"), persona(4, "Eva Rios")]);
    abrir({ estado: "en_investigacion", investigaciones: [investigacion()], acciones_permitidas: ["reasignar_investigador"] });
    pulsar("Reasignar");
    expect(await screen.findByRole("option", { name: /Eva Rios/ })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /Carlos Rojas/ })).toBeNull();
    const guardar = screen.getAllByRole("button", { name: "Reasignar" }).at(-1)!;
    cambiar("¿Quién investiga ahora?", "4");
    expect(guardar).toHaveProperty("disabled", true);
    cambiar("¿Por qué se reasigna?", " Conflicto ");
    api.accion.mockRejectedValueOnce(new AppError("UNKNOWN_ERROR", "x", { details: { investigador: ["No puede investigar."] } }));
    fireEvent.click(guardar);
    expect(await screen.findByText("No puede investigar.")).toBeTruthy();
    fireEvent.click(guardar);
    await waitFor(() => expect(api.accion).toHaveBeenLastCalledWith(9, "reasignar-investigador", { investigador: 4, motivo: "Conflicto" }));
  });

  it("guarda un avance incompleto, pero concluir exige los tres datos", async () => {
    abrir({ estado: "en_investigacion", investigaciones: [investigacion()], acciones_permitidas: ["investigar"] });
    cambiar("¿Qué encontraste?", " Sello frío ");
    expect(boton("Concluir investigación")).toHaveProperty("disabled", true);
    pulsar("Guardar avance");
    await waitFor(() => expect(api.guardarAvance).toHaveBeenCalledWith(9, { causa: "", conclusion: "Sello frío", procede: null }));
    await waitFor(() => expect(onListo).toHaveBeenCalledWith("Avance guardado"));
    cambiar("¿Cuál fue la causa?", "maquina");
    fireEvent.click(screen.getByLabelText("No procede"));
    pulsar("Concluir investigación");
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "concluir-investigacion", { causa: "maquina", conclusion: "Sello frío", procede: false }));
  });

  it("quien investiga declara su propio conflicto", async () => {
    abrir({ estado: "registrado", acciones_permitidas: ["declarar_conflicto"] });
    pulsar("Tengo un conflicto de interés");
    cambiar("¿Cuál es el conflicto?", "Aprobé el lote");
    pulsar("Declarar conflicto");
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "involucrados", { motivo: "Aprobé el lote", persona: 3 }));
  });

  it("retira a otra persona, pero no a uno mismo ni a la ejecutiva del cliente", async () => {
    abrir({
      acciones_permitidas: ["retirar_involucrado"],
      involucrados: [{ id: null, usuario: 1, nombre: "Juana Pérez", motivo: "A cargo" }, { id: 5, usuario: 3, nombre: "Carlos Rojas", motivo: "x" }, { id: 6, usuario: 4, nombre: "Eva Rios", motivo: "x" }],
    });
    expect(boton("Retirar a Juana Pérez")).toBeNull();
    expect(boton("Retirar a Carlos Rojas")).toBeNull();
    pulsar("Retirar a Eva Rios");
    cambiar("¿Por qué se retira?", "Error");
    pulsar("Retirar");
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "involucrados/6/retirar", { motivo: "Error" }));
  });

  it("no procede pide cuándo y cómo se informó al cliente", async () => {
    abrir({
      estado: "en_investigacion", acciones_permitidas: ["no_procede", "observar_investigacion"],
      investigaciones: [investigacion({ estado: "concluida", causa: "uso_cliente", causa_label: "Uso del cliente", conclusion: "Sobrepeso", procede: false, fecha_conclusion: "2026-12-28T13:00:00Z" })],
    });
    expect(screen.getByText("El reclamo no procede")).toBeTruthy();
    pulsar("Declarar que no procede");
    cambiar("¿Qué se le explicó al cliente?", "Sobrepeso");
    cambiar("¿Cuándo se le informó?", "2026-12-28");
    cambiar("¿Por qué medio?", "telefono");
    fireEvent.click(screen.getAllByRole("button", { name: "Declarar que no procede" }).at(-1)!);
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "no-procede", { motivo: "Sobrepeso", cliente_informado_en: "2026-12-28", cliente_informado_medio: "telefono" }));
  });

  it("en espera muestra el motivo y permite reanudar", async () => {
    abrir({ estado: "en_investigacion", en_espera: true, espera_motivo: "Falta la muestra", espera_desde: "2026-12-28T12:00:00Z", investigaciones: [investigacion()], acciones_permitidas: ["reanudar"] });
    expect(screen.getByRole("status").textContent).toContain("Falta la muestra");
    pulsar("Reanudar");
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "reanudar", {}));
  });
});
