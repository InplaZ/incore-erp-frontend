import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fechasRapidas, nombreDelDia, saludo } from "../agenda.model";
import type { ActividadComercial } from "../comercial.types";

const actualizar = vi.fn();
const crear = vi.fn();
const DIA = 86_400_000;

const actividad = (id: number, dias: number, datos: Partial<ActividadComercial> = {}) => ({
  id, cuenta_comercial: 1, solicitud_comercial: null, cotizacion_version: null, cotizaciones_relacionadas: [], usuario: 2,
  tipo: "llamada", descripcion: `Actividad ${id}`, fecha_programada: new Date(Date.now() + dias * DIA).toISOString(),
  fecha_completada: null, fecha_proxima: null, updated_at: new Date().toISOString(), estado: "pendiente", resultado: null, observaciones_privadas: "", ...datos,
}) as ActividadComercial;

let actividades: ActividadComercial[] = [];
let estadoOferta = "enviada";
const cliente = (id: number, ejecutivo: number, puede: boolean) => ({
  id, tipo_persona: "juridica", nombre_comercial: `Cliente ${id}`, razon_social: "", alias: "", estado: "cliente",
  ejecutivo_asignado: ejecutivo, ejecutivo_nombre: `Ejecutiva ${ejecutivo}`, puede_editar: puede,
});

vi.mock("../comercial.hooks", () => ({
  useActividadesComerciales: () => ({ data: actividades, isLoading: false, isError: false }),
  useCuentasComerciales: () => ({ data: [cliente(1, 2, true), cliente(2, 3, false)], isLoading: false }),
  useEjecutivosComerciales: () => ({ data: [{ id: 2 }, { id: 3 }], isLoading: false }),
  useHistorialActividad: () => ({
    data: [{ id: "a", categoria: "actividad", titulo: "Actividad reprogramada", detalle: "Del 20 al 24", fecha: "2026-12-20T10:00:00Z", usuario: "Maria Lopez", actividad: 1, solicitud: null, pedido: null }],
  }),
  useUpdateActividadComercial: () => ({ mutateAsync: actualizar, isPending: false }),
  useCreateActividadComercial: () => ({ mutateAsync: crear, isPending: false }),
  useSolicitudComercial: (id: number) => ({
    data: id ? { productosCotizados: [{ cotizacionVersion: { id: 9, version: 1, estado: estadoOferta } }] } : undefined, isLoading: false,
  }),
  useSolicitudesComerciales: () => ({
    data: [{ id: 30, cuenta_comercial: 1, cierre: { tipo: "automatico", motivo: "Pasaron 3 días sin respuesta", detalle: "", fecha: "2026-12-20T10:00:00Z", usuario: null } },
      { id: 31, cuenta_comercial: 1, estado: "esperando_respuesta", cierre: null }],
  }),
  useCotizaciones: () => ({ data: { results: [] } }),
}));
vi.mock("../components/RegistrarComunicacionModal", () => ({
  default: ({ accionInicial, cotizacionVersionInicial }: { accionInicial?: string; cotizacionVersionInicial?: number }) => <p>Modal {accionInicial} V{cotizacionVersionInicial}</p>,
}));
vi.mock("@/app/store/auth.store", () => ({
  useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: 2, first_name: "Maria" } }),
}));

import AgendaComercialPage from "./AgendaComercialPage";

const abrir = () => render(<MemoryRouter><AgendaComercialPage /></MemoryRouter>);
const tarjeta = (nombre: RegExp) => within(screen.getByRole("group", { name: "Filtrar actividades" })).getByRole("button", { name: nombre });
const visibles = () => screen.queryAllByText(/^Actividad \d+$/).map((item) => item.textContent);

describe("Agenda comercial", () => {
  beforeEach(() => {
    estadoOferta = "enviada";
    actualizar.mockReset().mockResolvedValue({});
    crear.mockReset().mockResolvedValue({});
    actividades = [
      actividad(1, -3), actividad(2, -10), actividad(3, 4),
      actividad(4, 4, { estado: "cancelada" }),
      actividad(5, -5, { cuenta_comercial: 2, usuario: 3 }),
      actividad(6, -1, { estado: "completada", resultado: "Interesado", fecha_completada: new Date().toISOString() }),
    ];
  });
  afterEach(cleanup);

  it("empieza en lo atrasado de mis clientes, lo más antiguo primero", () => {
    abrir();
    expect(visibles()).toEqual(["Actividad 2", "Actividad 1"]);
    expect(screen.getByText(/10 días de atraso/)).toBeTruthy();
    expect(tarjeta(/^Próximas/).textContent).toContain("1");
  });

  it("si hay algo para hoy, empieza por hoy", () => {
    actividades.push(actividad(7, 0));
    abrir();
    expect(visibles()).toEqual(["Actividad 7"]);
  });

  it("«Todas» incluye las de otra ejecutiva, sin acciones sobre ellas", () => {
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Todas" }));
    expect(visibles()).toEqual(["Actividad 2", "Actividad 5", "Actividad 1"]);
    expect(screen.getAllByRole("button", { name: "Completar" })).toHaveLength(2);
  });

  it("completar pide el resultado y agenda el próximo seguimiento", async () => {
    abrir();
    fireEvent.click(screen.getAllByRole("button", { name: "Completar" })[0]);
    const ventana = within(screen.getByRole("dialog"));
    const guardar = ventana.getByRole("button", { name: "Completar" }) as HTMLButtonElement;
    expect(guardar.disabled).toBe(true);
    fireEvent.click(ventana.getByRole("button", { name: "Interesado" }));
    fireEvent.click(ventana.getByRole("checkbox"));
    fireEvent.click(ventana.getByRole("button", { name: "En 1 semana" }));
    fireEvent.click(guardar);
    await waitFor(() => expect(screen.getByText("Actividad completada")).toBeTruthy());
    const { id, data } = actualizar.mock.calls[0][0];
    expect([id, data.estado, data.resultado]).toEqual([2, "completada", "Interesado"]);
    expect(new Date(data.fecha_proxima).getTime()).toBeGreaterThan(Date.now());
  });

  const completarConRechazo = () => {
    actividades = [actividad(8, -1, { solicitud_comercial: 21 })];
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Completar" }));
    const ventana = within(screen.getByRole("dialog"));
    fireEvent.click(ventana.getByRole("button", { name: "Rechaza propuesta" }));
    return ventana;
  };

  it("«Rechaza propuesta» pide el motivo y rechaza la oferta", async () => {
    const ventana = completarConRechazo();
    const guardar = ventana.getByRole("button", { name: "Completar y rechazar oferta" }) as HTMLButtonElement;
    expect(guardar.disabled).toBe(true);
    fireEvent.click(ventana.getByRole("button", { name: "Otro" }));
    expect(guardar.disabled).toBe(true); // «Otro» exige explicarlo
    fireEvent.click(ventana.getByRole("button", { name: "Precio" }));
    fireEvent.change(ventana.getByLabelText(/^Detalle/), { target: { value: "10% menos" } });
    fireEvent.click(guardar);
    await waitFor(() => expect(screen.getByText("Actividad completada y oferta rechazada")).toBeTruthy());
    expect(actualizar.mock.calls[0][0].data).toMatchObject({ motivo_rechazo: "precio", detalle_rechazo: "10% menos" });
  });

  it("si la oferta no fue enviada, solo guarda el resultado", async () => {
    estadoOferta = "borrador";
    const ventana = completarConRechazo();
    expect(ventana.getByText(/solo se guardará el resultado/)).toBeTruthy();
    fireEvent.click(ventana.getByRole("button", { name: "Completar" }));
    await waitFor(() => expect(actualizar).toHaveBeenCalled());
    expect(actualizar.mock.calls[0][0].data).not.toHaveProperty("motivo_rechazo");
  });

  it("explica por qué se cerró una oferta", () => {
    actividades = [actividad(9, -1, { solicitud_comercial: 30, estado: "completada" })];
    abrir();
    fireEvent.click(tarjeta(/^Completadas/));
    fireEvent.click(screen.getByRole("button", { name: /Cerrada por tiempo/ }));
    const ventana = within(screen.getByRole("dialog"));
    expect(ventana.getByText("Pasaron 3 días sin respuesta")).toBeTruthy();
    expect(ventana.getByText("El sistema, automáticamente")).toBeTruthy();
  });

  it("cancelar avisa, se puede deshacer y queda en Canceladas", async () => {
    abrir();
    expect(tarjeta(/^Canceladas/).textContent).toContain("1");
    fireEvent.click(screen.getByRole("button", { name: "Más acciones para Actividad 2" }));
    expect(screen.queryByRole("button", { name: "Eliminar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Cancelar/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(2));
    expect(actualizar.mock.calls.map(([llamada]) => [llamada.id, llamada.data.estado])).toEqual([[2, "cancelada"], [2, "pendiente"]]);
    fireEvent.click(tarjeta(/^Canceladas/));
    expect(visibles()).toEqual(["Actividad 4"]);
  });

  it("muestra el historial de una actividad", () => {
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Más acciones para Actividad 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Ver historial" }));
    const ventana = within(screen.getByRole("dialog"));
    expect(ventana.getByText("Actividad reprogramada")).toBeTruthy();
    expect(ventana.getByText("Maria Lopez")).toBeTruthy();
  });

  it("avisa si falta el motivo de un rechazo y permite registrarlo", () => {
    const rechazo = { estado: "completada" as const, resultado: "Rechaza propuesta" };
    actividades = [actividad(10, -1, { ...rechazo, solicitud_comercial: 31 }), actividad(11, -1, { ...rechazo, solicitud_comercial: 30 })];
    abrir();
    fireEvent.click(tarjeta(/^Completadas/));
    fireEvent.click(screen.getByRole("button", { name: "Registrar motivo" }));
    expect(screen.getByText("Modal rechazar V9")).toBeTruthy();
  });

  it("reprograma con un atajo", async () => {
    abrir();
    fireEvent.click(screen.getAllByRole("button", { name: "Reprogramar" })[0]);
    const ventana = within(screen.getByRole("dialog"));
    fireEvent.click(ventana.getByRole("button", { name: "En 3 días" }));
    fireEvent.click(ventana.getByRole("button", { name: "Reprogramar" }));
    await waitFor(() => expect(screen.getByText("Actividad reprogramada")).toBeTruthy());
    expect(Object.keys(actualizar.mock.calls[0][0].data)).toEqual(["fecha_programada"]);
  });

  it("registra algo que ya se realizó", async () => {
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Nueva actividad" }));
    const ventana = within(screen.getByRole("dialog"));
    // Solo ofrece los clientes que gestiona.
    expect(ventana.queryByRole("option", { name: "Cliente 2" })).toBeNull();
    fireEvent.click(ventana.getByRole("button", { name: /Ya se realizó/ }));
    fireEvent.change(ventana.getByLabelText("Cliente"), { target: { value: "1" } });
    fireEvent.change(ventana.getByLabelText("¿Qué ocurrió?"), { target: { value: "Llamé" } });
    fireEvent.click(ventana.getByRole("button", { name: "No contesta" }));
    fireEvent.click(ventana.getByRole("button", { name: "Registrar" }));
    await waitFor(() => expect(crear).toHaveBeenCalled());
    expect(crear.mock.calls[0][0]).toMatchObject({ cuenta_comercial: 1, estado: "completada", resultado: "No contesta", fecha_proxima: null });
  });
});

describe("Fechas de la agenda", () => {
  it("saluda según la hora y nombra los días", () => {
    expect([8, 15, 21].map((hora) => saludo(new Date(2026, 11, 24, hora)))).toEqual(["Buenos días", "Buenas tardes", "Buenas noches"]);
    expect(nombreDelDia(new Date(2026, 11, 25), new Date(2026, 11, 24, 23))).toMatch(/^Mañana, viernes/);
  });

  it("los atajos evitan el fin de semana", () => {
    const viernes = new Date(2026, 11, 25, 17, 40);
    const atajos = fechasRapidas(viernes);
    expect(atajos[0].nombre).toBe("Lunes 9:00");
    expect(atajos.every(({ fecha }) => fecha.getDay() !== 0 && fecha.getDay() !== 6)).toBe(true);
    expect(fechasRapidas(new Date(2026, 11, 24, 9, 10))[0].nombre).toBe("Más tarde hoy");
  });
});
