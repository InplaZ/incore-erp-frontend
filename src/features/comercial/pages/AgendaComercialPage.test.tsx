import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { aCampo, diasRapidos, nombreDelDia } from "../agenda.model";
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
const cliente = { id: 1, tipo_persona: "juridica", nombre_comercial: "El Ceibo", razon_social: "", alias: "", ejecutivo_asignado: 2, ejecutivo_nombre: "Maria", puede_editar: true, telefono: "+591 22281898", contactos: [], contacto_principal: { nombres: "Antoni", apellido_paterno: "Rojas", telefono: "+591 70000000" } as unknown };

let ofertas: OfertaNegociacion[] = [];
let actividades: ActividadComercial[] = [];
let clientes: unknown[] = [];
vi.mock("../comercial.hooks", () => ({
  useNegociaciones: () => ({ data: ofertas, isLoading: false, isError: false }),
  useActividadesComerciales: () => ({ data: actividades, isLoading: false, isError: false }),
  useCuentasComerciales: () => ({ data: clientes, isLoading: false }),
  useRegistrarContacto: () => ({ mutateAsync: contactar, isPending: false }),
  useUpdateActividadComercial: () => ({ mutateAsync: actualizar, isPending: false }),
  useCreateActividadComercial: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSolicitudComercial: () => ({ data: undefined }),
  useSolicitudesComerciales: () => ({ data: [] }),
  useCotizaciones: () => ({ data: { results: [] } }),
}));
vi.mock("@/app/store/auth.store", () => ({
  useAuthStore: (selector: (estado: unknown) => unknown) => selector({ user: { id: 2, first_name: "Maria" }, hasPermission: () => true }),
}));

import ContadorAgenda from "../components/ContadorAgenda";
import AgendaComercialPage from "./AgendaComercialPage";

const abrir = () => render(<MemoryRouter><AgendaComercialPage /></MemoryRouter>);
const boton = (nombre: string | RegExp) => screen.getByRole("button", { name: nombre });
const tarjeta = (nombre: RegExp) => within(screen.getByRole("group", { name: "Filtrar actividades" })).getByRole("button", { name: nombre });
const visibles = () => screen.queryAllByText(/^(OF-\d+|Actividad \d+)$/).map((item) => item.textContent);

describe("Mi agenda", () => {
  beforeEach(() => {
    contactar.mockReset().mockResolvedValue({ proximo: en(1) });
    actualizar.mockReset().mockResolvedValue({});
    clientes = [cliente];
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
    expect(visibles()).toEqual(["Actividad 8", "OF-1"]);
    expect(screen.getByText(/10 días de atraso/)).toBeTruthy();
    expect(tarjeta(/^Para hoy/).textContent).toBe("Para hoy22 atrasadas");
    expect(["Próximas", "Terminadas"].map((nombre) => tarjeta(new RegExp(`^${nombre}`)).textContent?.match(/\d+/)?.[0])).toEqual(["1", "3"]);
    expect(screen.queryByRole("button", { name: "Completar" })).toBeNull();
  });

  it("la conversación distingue el cambio del cliente de la corrección nuestra", () => {
    abrir();
    fireEvent.click(boton("Ver conversación de OF-1"));
    expect(screen.getByRole("dialog", { name: "Cliente 1 · OF-1" })).toBeTruthy();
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
    // El atajo pone solo el día: sin hora no se guarda.
    expect((ventana.getByRole("button", { name: "Guardar fecha" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(ventana.getByLabelText(/^¿A qué hora/), { target: { value: "15:45" } });
    fireEvent.click(ventana.getByRole("button", { name: "Guardar fecha" }));
    await waitFor(() => expect(contactar).toHaveBeenCalled());
    expect(aCampo(new Date(contactar.mock.calls[0][0].datos.fecha))).toMatch(/T15:45$/);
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
    fireEvent.click(tarjeta(/^Terminadas/));
    expect(visibles()).toEqual(["OF-3", "OF-4", "OF-5"]);
    expect(screen.getByRole("link", { name: "Ver pedido PED-92" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registrar contacto" })).toBeNull();
    fireEvent.click(boton(/Rechazada/));
    expect(within(screen.getByRole("dialog")).getByText("Precio")).toBeTruthy();
  });

  it("lo agendado para un pedido se ve en su fecha y dice de qué pedido es", async () => {
    // De la oferta 3, ya aceptada: lo pendiente aparece; lo hecho queda en su conversación.
    actividades = [actividad(20, 0, { solicitud_comercial: 103 }), actividad(21, 0, { solicitud_comercial: 103, estado: "completada" }),
      actividad(22, 0, { solicitud_comercial: 103, tipo: "seguimiento" }), actividad(23, 0, { solicitud_comercial: 104 })];
    abrir();
    expect(visibles()).toEqual(expect.arrayContaining(["OF-1", "Actividad 20", "Actividad 23"]));
    expect(visibles()).not.toContain("Actividad 21");
    expect(visibles()).not.toContain("Actividad 22");
    expect(screen.getByRole("link", { name: "Pedido PED-92" }).getAttribute("href")).toBe("/pedido?pedido=92");
    expect(screen.queryByRole("link", { name: "Crear oferta" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Buscar en toda la agenda"), { target: { value: "ped-92" } });
    expect(visibles()).toEqual(["Actividad 20", "OF-3"]);
  });

  it("desde un pedido se agenda su seguimiento", () => {
    abrir();
    fireEvent.click(tarjeta(/^Terminadas/));
    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Agendar seguimiento" }));
    const ventana = within(screen.getByRole("dialog", { name: "Agendar seguimiento" }));
    expect((ventana.getByLabelText(/^¿Es por un pedido u oferta/) as HTMLSelectElement).selectedOptions[0].text).toBe("PED-92 · Bolsa negra");
  });

  it("al editar, cambiar el día conserva la hora y la hora se puede cambiar", async () => {
    actividades = [actividad(8, 0)];
    ofertas = [];
    abrir();
    fireEvent.click(boton("Más acciones para Actividad 8"));
    fireEvent.click(screen.getByText(/^Editar/));
    const ventana = within(screen.getByRole("dialog", { name: "Editar actividad" }));
    const hora = ventana.getByLabelText(/^¿A qué hora/) as HTMLInputElement;
    const antes = hora.value;
    fireEvent.click(ventana.getByRole("button", { name: "En 1 semana" }));
    expect(hora.value).toBe(antes);
    fireEvent.change(hora, { target: { value: "16:20" } });
    fireEvent.click(ventana.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(actualizar).toHaveBeenCalled());
    expect(aCampo(new Date(actualizar.mock.calls[0][0].data.fecha_programada))).toMatch(/T16:20$/);
  });

  it("las de otra ejecutiva se consultan sin registrar", () => {
    abrir();
    fireEvent.click(boton("Todos"));
    expect(visibles()).toContain("OF-6");
    expect(screen.getAllByRole("button", { name: "Registrar contacto" })).toHaveLength(2);
  });

  it("busca en todos los grupos y dice en cuál está", () => {
    abrir();
    fireEvent.change(screen.getByLabelText("Buscar en toda la agenda"), { target: { value: "of-2" } });
    expect(visibles()).toEqual(["OF-2"]);
    expect(within(screen.getByRole("table")).getByText("Próxima")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Buscar en toda la agenda"), { target: { value: "bolsa" } });
    // Lo pendiente primero y lo terminado al final.
    expect(visibles()).toEqual(["OF-1", "OF-2", "OF-3", "OF-4", "OF-5"]);
    fireEvent.click(tarjeta(/^Para hoy/));
    expect(visibles()).toEqual(["Actividad 8", "OF-1"]);
  });

  it("junta lo atrasado con lo de hoy, lo atrasado primero, y el menú cuenta lo mismo", () => {
    ofertas = [oferta(2, 0), oferta(1, -3), oferta(7, 4)];
    actividades = [];
    abrir();
    expect(visibles()).toEqual(["OF-1", "OF-2"]);
    cleanup();
    render(<ContadorAgenda />);
    expect(screen.getByLabelText("2 para hoy, 1 atrasada").textContent).toBe("2");
  });

  it("muestra a quién llamar, con WhatsApp solo si es celular", () => {
    ofertas = [oferta(1, 0)];
    actividades = [];
    abrir();
    expect(screen.getByText("Antoni Rojas")).toBeTruthy();
    expect(screen.getByRole("link", { name: "+591 70000000" }).getAttribute("href")).toBe("tel:+59170000000");
    expect(screen.getByRole("link", { name: /^Escribir por WhatsApp/ }).getAttribute("href")).toBe("https://wa.me/59170000000");
    cleanup();
    clientes = [{ ...cliente, contacto_principal: null }];
    abrir();
    expect(screen.getByRole("link", { name: "+591 22281898" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^Escribir por WhatsApp/ })).toBeNull();
    cleanup();
    clientes = [{ ...cliente, contacto_principal: null, telefono: "" }];
    abrir();
    expect(screen.getByRole("link", { name: "Agregar teléfono" }).getAttribute("href")).toBe("/clientes/1?seccion=contactos");
  });

  it("lo que revisa Producción no cuenta como atraso, salvo que ella haya agendado algo", () => {
    ofertas = [oferta(1, -3, { situacion: "en_revision", turno: "ejecutiva" })];
    actividades = [actividad(7, -3, { solicitud_comercial: 101, tipo: "seguimiento" })];
    abrir();
    expect(visibles()).toEqual([]);
    fireEvent.click(tarjeta(/^Próximas/));
    expect(screen.getByText("Depende de Producción")).toBeTruthy();
    cleanup();
    actividades = [...actividades, actividad(9, -1, { solicitud_comercial: 101, tipo: "visita" })];
    abrir();
    expect(visibles()).toEqual(["OF-1"]);
    expect(screen.getByText("1 día de atraso")).toBeTruthy();
  });

  it("separa el próximo contacto del cierre automático", () => {
    ofertas = [oferta(1, 3, { vence: en(0.01) })];
    abrir();
    expect(screen.getByText(/^Próximo contacto: .* a las/)).toBeTruthy();
    expect(screen.getByText(/^Se cierra sola .* a las/)).toBeTruthy();
  });

  it("muestra que hay más actividades de la oferta y permite cambiarlas", async () => {
    actividades = [actividad(7, -3, { solicitud_comercial: 101 }), actividad(9, 5, { solicitud_comercial: 101, descripcion: "Visitar la planta" })];
    abrir();
    fireEvent.click(boton("+1 actividad más"));
    const ventana = within(screen.getByRole("dialog"));
    expect(ventana.getByText("Por hacer (2)")).toBeTruthy();
    fireEvent.click(ventana.getByRole("button", { name: "Más acciones para Visitar la planta" }));
    fireEvent.click(ventana.getByRole("button", { name: /^Cancelar/ }));
    await waitFor(() => expect(actualizar.mock.calls[0][0]).toMatchObject({ id: 9, data: { estado: "cancelada" } }));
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
  it("nombra los días", () => {
    expect(nombreDelDia(new Date(2026, 11, 25), new Date(2026, 11, 24, 23))).toMatch(/^Mañana, viernes/);
  });

  it("los atajos evitan el fin de semana", () => {
    const viernes = new Date(2026, 11, 25, 17, 40);
    const atajos = diasRapidos(viernes);
    expect(atajos.map(({ nombre }) => nombre)).toEqual(["Hoy", "Lunes", "En 3 días", "En 1 semana"]);
    expect(atajos.slice(1).every(({ fecha }) => fecha.getDay() !== 0 && fecha.getDay() !== 6)).toBe(true);
    expect(diasRapidos(new Date(2026, 11, 24, 9, 10))[1].nombre).toBe("Mañana");
  });
});
