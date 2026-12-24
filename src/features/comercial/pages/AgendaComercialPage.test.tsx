import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fechasRapidas, nombreDelDia, saludo } from "../agenda.model";
import type { ActividadComercial, MovimientoNegociacion, OfertaNegociacion } from "../comercial.types";

const contactar = vi.fn();
const actualizar = vi.fn();
const DIA = 86_400_000;
const en = (dias: number) => new Date(Date.now() + dias * DIA).toISOString();

const mov = (id: string, tipo: MovimientoNegociacion["tipo"], lado: MovimientoNegociacion["lado"], datos: Partial<MovimientoNegociacion> = {}): MovimientoNegociacion => ({
  id, tipo, lado, titulo: "", texto: "", motivo: "", fecha: en(-1), usuario: "Maria", medio: "", version: null, total: null, moneda: null, cambios: [], ...datos,
});
const oferta = (id: number, dias: number | null, datos: Partial<OfertaNegociacion> = {}): OfertaNegociacion => ({
  id, solicitud: id + 100, numero: `OF-${id}`, cuenta_comercial: 1, cliente: `Cliente ${id}`, ejecutivo: "Maria", gestiona: true, mia: true,
  descripcion: "Bolsa negra", turno: "cliente", situacion: "esperando", desde: en(-1), vence: null,
  proximo: dias === null ? null : { fecha: en(dias), descripcion: "" },
  version: { id: id * 10, numero: 1, estado: "enviada", moneda: "BOB", total: "3642.80" }, cierre: null, pedido: null, movimientos: [], ...datos,
});
const actividad = (id: number, dias: number, datos: Partial<ActividadComercial> = {}) => ({
  id, cuenta_comercial: 1, solicitud_comercial: null, cotizacion_version: null, cotizaciones_relacionadas: [], usuario: 2,
  tipo: "llamada", descripcion: `Actividad ${id}`, fecha_programada: en(dias), fecha_completada: null, fecha_proxima: null,
  updated_at: en(0), estado: "pendiente", resultado: null, observaciones_privadas: "", ...datos,
}) as ActividadComercial;
const cliente = { id: 1, tipo_persona: "juridica", nombre_comercial: "El Ceibo", razon_social: "", alias: "", ejecutivo_asignado: 2, ejecutivo_nombre: "Maria", puede_editar: true };

let ofertas: OfertaNegociacion[] = [];
let actividades: ActividadComercial[] = [];
vi.mock("../comercial.hooks", () => ({
  useNegociaciones: () => ({ data: ofertas, isLoading: false, isError: false }),
  useActividadesComerciales: () => ({ data: actividades, isLoading: false, isError: false }),
  useCuentasComerciales: () => ({ data: [cliente], isLoading: false }),
  useRegistrarContacto: () => ({ mutateAsync: contactar, isPending: false }),
  useUpdateActividadComercial: () => ({ mutateAsync: actualizar, isPending: false }),
  useCreateActividadComercial: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSolicitudComercial: () => ({ data: undefined }),
  useSolicitudesComerciales: () => ({ data: [] }),
  useCotizaciones: () => ({ data: { results: [] } }),
}));
vi.mock("@/app/store/auth.store", () => ({
  useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: 2, first_name: "Maria" } }),
}));

import AgendaComercialPage from "./AgendaComercialPage";

const abrir = () => render(<MemoryRouter><AgendaComercialPage /></MemoryRouter>);
const boton = (nombre: string | RegExp) => screen.getByRole("button", { name: nombre });
const tarjeta = (nombre: RegExp) => within(screen.getByRole("group", { name: "Filtrar actividades" })).getByRole("button", { name: nombre });
const visibles = () => screen.queryAllByText(/^(Cliente \d+ · OF-\d+|Actividad \d+)$/).map((item) => item.textContent);

describe("Seguimiento", () => {
  beforeEach(() => {
    contactar.mockReset().mockResolvedValue({ proximo: en(1) });
    actualizar.mockReset().mockResolvedValue({});
    ofertas = [
      oferta(1, -3, { movimientos: [
        mov("a", "envio", "ejecutiva", { version: 1, total: "3642.80", moneda: "BOB" }),
        mov("b", "cambio", "cliente", { texto: "Color o diseño. Azul" }),
        mov("c", "correccion", "ejecutiva", { titulo: "Corrección nuestra", texto: "Era 1 cm menos" }),
      ] }),
      oferta(2, 4),
      oferta(3, null, { turno: "terminada", situacion: "aceptada", pedido: { id: 92, numero: "PED-92" } }),
      oferta(4, null, { turno: "terminada", situacion: "terminada", cierre: { tipo: "rechazo", motivo: "Precio", detalle: "", fecha: en(-1), usuario: "Maria" } }),
      oferta(5, null, { turno: "terminada", situacion: "terminada", cierre: { tipo: "automatico", motivo: "3 días", detalle: "", fecha: en(-1), usuario: null } }),
      oferta(6, -5, { mia: false, gestiona: false, ejecutivo: "Ana" }),
    ];
    // La 7 pertenece a la oferta 1: no se repite como fila aparte.
    actividades = [actividad(7, -3, { solicitud_comercial: 101 }), actividad(8, -10)];
  });
  afterEach(cleanup);

  it("reúne ofertas y actividades sin oferta, lo más atrasado primero", () => {
    abrir();
    expect(visibles()).toEqual(["Actividad 8", "Cliente 1 · OF-1"]);
    expect(screen.getByText(/10 días de atraso/)).toBeTruthy();
    expect(["Próximas", "Completadas", "Canceladas"].map((nombre) => tarjeta(new RegExp(`^${nombre}`)).textContent?.match(/\d+/)?.[0])).toEqual(["1", "2", "1"]);
    expect(screen.queryByRole("button", { name: "Completar" })).toBeNull();
  });

  it("la conversación distingue el cambio del cliente de la corrección nuestra", () => {
    abrir();
    fireEvent.click(boton(/Cliente 1/));
    expect(screen.getByText("El cliente pide un cambio")).toBeTruthy();
    expect(screen.getByText("Corrección nuestra")).toBeTruthy();
    expect(screen.getByText("Era 1 cm menos")).toBeTruthy();
  });

  it("un toque registra que no contestó y dice cuándo vuelve", async () => {
    abrir();
    fireEvent.click(screen.getAllByRole("button", { name: "Registrar contacto" })[1]);
    const ventana = within(screen.getByRole("dialog"));
    fireEvent.click(ventana.getByRole("button", { name: /^No contestó/ }));
    await waitFor(() => expect(screen.getByText("Contacto registrado")).toBeTruthy());
    expect(contactar.mock.calls[0][0]).toMatchObject({ solicitud: 101, datos: { resultado: "no_contesto", medio: "telefono" } });
    expect(screen.getByText(/^Próximo contacto: mañana/)).toBeTruthy();
  });

  it("para otro día pide la fecha; la nota sola necesita texto", async () => {
    abrir();
    fireEvent.click(screen.getAllByRole("button", { name: "Registrar contacto" })[1]);
    const ventana = within(screen.getByRole("dialog"));
    expect((ventana.getByRole("button", { name: /^Solo guardar/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(ventana.getByRole("button", { name: /^Hablar otro día/ }));
    expect(contactar).not.toHaveBeenCalled();
    fireEvent.click(ventana.getByRole("button", { name: "En 1 semana" }));
    fireEvent.click(ventana.getByRole("button", { name: "Guardar fecha" }));
    await waitFor(() => expect(contactar).toHaveBeenCalled());
    expect(new Date(contactar.mock.calls[0][0].datos.fecha).getTime()).toBeGreaterThan(Date.now() + 5 * DIA);
  });

  it("sin oferta se puede dar por terminado o crear la oferta", async () => {
    abrir();
    expect(screen.getByRole("link", { name: "Crear oferta" }).getAttribute("href")).toBe("/requerimientos/?cliente=1");
    fireEvent.click(screen.getAllByRole("button", { name: "Registrar contacto" })[0]);
    contactar.mockResolvedValue({ proximo: null });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Listo/ }));
    await waitFor(() => expect(contactar.mock.calls[0][0]).toMatchObject({ actividad: 8, datos: { resultado: "listo" } }));
  });

  it("lo terminado muestra el pedido o el motivo, sin pedir nada más", () => {
    abrir();
    fireEvent.click(tarjeta(/^Completadas/));
    expect(visibles()).toEqual(["Cliente 3 · OF-3", "Cliente 4 · OF-4"]);
    expect(screen.getByRole("link", { name: "Ver pedido" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registrar contacto" })).toBeNull();
    fireEvent.click(boton(/Rechazada/));
    expect(within(screen.getByRole("dialog")).getByText("Precio")).toBeTruthy();
  });

  it("las de otra ejecutiva se consultan sin registrar", () => {
    abrir();
    fireEvent.click(boton("Todos"));
    expect(visibles()).toContain("Cliente 6 · OF-6");
    expect(screen.getAllByRole("button", { name: "Registrar contacto" })).toHaveLength(2);
  });

  it("cancelar una actividad se puede deshacer", async () => {
    abrir();
    fireEvent.click(boton("Más acciones para Actividad 8"));
    fireEvent.click(boton(/^Cancelar/));
    fireEvent.click(await screen.findByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(actualizar.mock.calls.map(([llamada]) => llamada.data.estado)).toEqual(["cancelada", "pendiente"]));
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
