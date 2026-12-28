import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/app/errors/app-error";

import type { Reclamo, SolucionReclamo as Solucion, TareaReclamo } from "../reclamos.types";

const api = vi.hoisted(() => ({ accion: vi.fn(), corregirSolucion: vi.fn(), responsables: vi.fn(), personas: vi.fn() }));
vi.mock("../reclamos.api", () => ({ reclamosApi: api }));
vi.mock("@/app/store/auth.store", () => ({ useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: 3 } }) }));

import CiclosAnteriores from "./CiclosAnteriores";
import SolucionReclamo from "./SolucionReclamo";
import VerificacionReclamo from "./VerificacionReclamo";

const tarea = (id: number, responsable: number, datos: Partial<TareaReclamo> = {}): TareaReclamo => ({
  id, descripcion: `Tarea ${id}`, responsable, responsable_nombre: "Eva Rios", fecha_compromiso: "2026-12-30", estado: "pendiente", fecha_realizada: null, resultado: "", ...datos,
});
const solucion = (datos: Partial<Solucion> = {}): Solucion => ({
  id: 1, ciclo: 1, investigacion_ciclo: 1, responsable: 3, responsable_nombre: "Carlos Rojas", estado: "pendiente", estado_label: "Pendiente", tipo: "reposicion", tipo_label: "Reposición",
  descripcion: "Reponer 500", fecha_compromiso: "2026-12-30", referencia: "", resultado: "", fecha_ejecucion: null, motivo_descarte: "", conformidad: "pendiente", conformidad_label: "Pendiente",
  conformidad_fecha: null, conformidad_medio: "", conformidad_detalle: "", acciones: [], ...datos,
});
const ejecutada = (datos: Partial<Solucion> = {}) => solucion({ estado: "ejecutada", estado_label: "Ejecutada", resultado: "Entregado", fecha_ejecucion: "2026-12-20", ...datos });
const onListo = vi.fn();
const abrir = (Panel: typeof SolucionReclamo, datos: Partial<Reclamo>) => render(
  <QueryClientProvider client={new QueryClient()}>
    <Panel onListo={onListo} reclamo={{ id: 9, numero: "REC-00009", ciclo: 1, estado: "en_solucion", en_espera: false, investigaciones: [], soluciones: [], verificacion: null, acciones_permitidas: [], ...datos } as unknown as Reclamo} />
  </QueryClientProvider>,
);
const pulsar = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const boton = (name: string) => screen.queryByRole("button", { name });
const guardar = (name: string) => within(screen.getByRole("dialog")).getByRole("button", { name });
const cambiar = (campo: string, value: string) => fireEvent.change(screen.getByLabelText(campo), { target: { value } });

beforeEach(() => {
  Object.values(api).forEach((funcion) => funcion.mockReset());
  onListo.mockReset();
  api.accion.mockResolvedValue({ id: 9 });
  api.corregirSolucion.mockResolvedValue({ id: 9 });
  api.responsables.mockResolvedValue([{ id: 3, nombre: "Carlos Rojas", roles: ["Jefe de Producción"] }]);
  api.personas.mockResolvedValue([]);
});
afterEach(cleanup);

describe("SolucionReclamo", () => {
  it("no aparece hasta que se puede proponer", () => {
    const { container } = abrir(SolucionReclamo, { estado: "en_investigacion" });
    expect(container.textContent).toBe("");
  });

  it("propone con los datos obligatorios y muestra el error junto al campo", async () => {
    abrir(SolucionReclamo, { estado: "en_investigacion", acciones_permitidas: ["proponer_solucion"] });
    pulsar("Proponer solución");
    await screen.findByRole("option", { name: /Carlos Rojas/ });
    cambiar("¿Qué se hará?", "reposicion");
    cambiar("Detalle", " Reponer ");
    cambiar("¿Para cuándo?", "2099-01-01");
    expect(guardar("Proponer solución")).toHaveProperty("disabled", true);
    cambiar("¿Quién se encarga?", "3");
    api.accion.mockRejectedValueOnce(new AppError("UNKNOWN_ERROR", "x", { details: { responsable: ["No tiene permiso."] } }));
    fireEvent.click(guardar("Proponer solución"));
    expect(await screen.findByText("No tiene permiso.")).toBeTruthy();
    fireEvent.click(guardar("Proponer solución"));
    await waitFor(() => expect(onListo).toHaveBeenCalledWith("Solución propuesta"));
    expect(api.accion).toHaveBeenLastCalledWith(9, "solucion", { tipo: "reposicion", descripcion: "Reponer", responsable: "3", fecha_compromiso: "2099-01-01", referencia: "" });
  });

  it("no se marca como ejecutada con tareas pendientes", () => {
    abrir(SolucionReclamo, { soluciones: [solucion({ acciones: [tarea(5, 4)] })], acciones_permitidas: ["ejecutar_solucion", "crear_tarea"] });
    expect(boton("Marcar como ejecutada")).toHaveProperty("disabled", true);
    expect(boton("Completar Tarea 5")).toBeTruthy();
    expect(boton("Cancelar Tarea 5")).toBeTruthy();
  });

  it("quien no es responsable solo completa sus tareas", async () => {
    abrir(SolucionReclamo, { soluciones: [solucion({ responsable: 8, acciones: [tarea(5, 3), tarea(6, 4), tarea(7, 3, { estado: "completada", resultado: "Hecho" })] })] });
    expect(boton("Cancelar Tarea 5")).toBeNull();
    expect(boton("Completar Tarea 6")).toBeNull();
    expect(boton("Completar Tarea 7")).toBeNull();
    pulsar("Completar Tarea 5");
    cambiar("¿Qué se hizo?", "Listo");
    fireEvent.click(guardar("Completar"));
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "acciones/5/completar", { resultado: "Listo" }));
  });

  it("quien investigó corrige sin cambiar al responsable", async () => {
    abrir(SolucionReclamo, { soluciones: [solucion()], acciones_permitidas: ["corregir_solucion"] });
    pulsar("Corregir solución");
    expect(screen.queryByLabelText("¿Quién se encarga?")).toBeNull();
    cambiar("Detalle", "Reponer 600");
    fireEvent.click(guardar("Guardar cambios"));
    await waitFor(() => expect(api.corregirSolucion).toHaveBeenCalledWith(9, { tipo: "reposicion", descripcion: "Reponer 600", fecha_compromiso: "2026-12-30", referencia: "" }));
  });
});

describe("VerificacionReclamo", () => {
  const enVerificacion = (datos: Partial<Reclamo> = {}): Partial<Reclamo> => ({
    estado: "en_verificacion", soluciones: [ejecutada()], acciones_permitidas: ["registrar_respuesta"],
    verificacion: { sin_respuesta_desde: "2026-12-28", intentos: 1, falta_para_sin_respuesta: "Primero anota al menos 2 intentos de contacto." }, ...datos,
  });

  it("no ofrece «No respondió» antes de tiempo y explica qué falta", () => {
    abrir(VerificacionReclamo, enVerificacion());
    expect(screen.getByText(/anotados: 1/).textContent).toContain("primero anota al menos 2");
    pulsar("Registrar respuesta");
    expect(screen.queryByRole("option", { name: "No respondió" })).toBeNull();
  });

  it("si no respondió no pide fecha ni medio", async () => {
    abrir(VerificacionReclamo, enVerificacion({ verificacion: { sin_respuesta_desde: "2026-12-28", intentos: 2, falta_para_sin_respuesta: "" } }));
    pulsar("Registrar respuesta");
    cambiar("¿Quedó conforme?", "sin_respuesta");
    expect(screen.queryByLabelText("¿Por qué medio?")).toBeNull();
    fireEvent.click(guardar("Guardar respuesta"));
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "conformidad", { conformidad: "sin_respuesta", detalle: "" }));
  });

  it("cerrar con un cliente no conforme exige justificarlo", async () => {
    abrir(VerificacionReclamo, enVerificacion({ soluciones: [ejecutada({ conformidad: "no_conforme", conformidad_label: "No conforme", conformidad_detalle: "Quiere dinero" })], acciones_permitidas: ["registrar_respuesta", "cerrar", "reabrir", "reabrir_en_solucion"] }));
    expect(boton("Buscar otra solución")).toBeTruthy();
    pulsar("Cerrar reclamo");
    expect(guardar("Cerrar reclamo")).toHaveProperty("disabled", true);
    cambiar("¿Por qué se cierra si no quedó conforme?", "Ya se repuso");
    fireEvent.click(guardar("Cerrar reclamo"));
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "cerrar", { motivo: "Ya se repuso" }));
  });

  it("un reclamo no procedente solo se reabre para investigar", async () => {
    abrir(VerificacionReclamo, { estado: "no_procede", acciones_permitidas: ["reabrir"] });
    pulsar("Reabrir");
    expect(screen.queryByRole("option", { name: "Proponer otra solución" })).toBeNull();
    cambiar("¿Por qué?", "Hay más pruebas");
    fireEvent.click(guardar("Continuar"));
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith(9, "reabrir", { motivo: "Hay más pruebas", desde: "investigacion" }));
  });
});

it("los ciclos anteriores quedan a la vista", () => {
  render(<CiclosAnteriores reclamo={{ ciclo: 3, investigaciones: [], soluciones: [ejecutada({ conformidad: "conforme", conformidad_label: "Conforme" }), ejecutada({ id: 2, ciclo: 2 })] } as unknown as Reclamo} />);
  expect(screen.getAllByText(/^Ciclo/).map((item) => item.textContent)).toEqual(["Ciclo 2", "Ciclo 1 (primera atención)"]);
  expect(screen.getByText("Conforme")).toBeTruthy();
});
