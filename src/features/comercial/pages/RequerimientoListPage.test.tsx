import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as hooks from "../comercial.hooks";
import { cotizacionesVersionesApi } from "../comercial.api";
import RequerimientosListPage from "./RequerimientoListPage";

vi.mock("../comercial.hooks");
vi.mock("../comercial.api", () => ({ cotizacionesVersionesApi: { pdf: vi.fn(() => new Promise(() => {})) } }));

const consulta = (data: unknown, extra = {}) => ({ data, isLoading: false, isError: false, error: null, ...extra }) as never;

const solicitud = (id: number, estado: string, cuenta: number, codigo: number | null) => ({
  id, estado, cuenta_comercial: cuenta, codigo_cliente: codigo,
  fecha: "2026-12-23T01:00:00Z", created_at: `2026-12-2${id}T12:00:00Z`, fecha_entrega: "2027-01-02",
});
const version = (id: number, cotizacion: number, numero: number, estado: string, precio: string, extra = {}) => ({
  id, cotizacion, version: numero, estado, precio_total: precio, moneda: "BOB",
  plazo_entrega_dias: 15, tipo_dias: "calendario", fecha_entrega_comprometida: "2027-01-07", validez_dias: 10, ...extra,
});

function preparar({ versiones = consulta({ results: [
  version(100, 10, 1, "aceptada", "500.00"),
  version(101, 10, 2, "borrador", "900.00"),
  version(200, 20, 1, "enviada", "70.00", { moneda: "USD", tipo_dias: "habiles" }),
] }) } = {}) {
  vi.mocked(hooks.useSolicitudesComerciales).mockReturnValue(consulta([
    solicitud(1, "confirmada", 51, 7001), solicitud(2, "esperando_respuesta", 52, null), solicitud(3, "en_viabilidad", 52, null),
  ]));
  vi.mocked(hooks.useCuentasComerciales).mockReturnValue(consulta([
    { id: 51, tipo_persona: "juridica", razon_social: "CEIBO SRL", alias: "El Ceibo" },
    { id: 52, tipo_persona: "natural", razon_social: "", nombres: "Ana", apellido_paterno: "Quispe", apellido_materno: "Mamani", alias: "" },
  ]));
  vi.mocked(hooks.useEjecutivosComerciales).mockReturnValue(consulta([]));
  vi.mocked(hooks.useCotizaciones).mockReturnValue(consulta({ results: [
    { id: 10, solicitud_comercial: 1, numero: "OF-001" }, { id: 20, solicitud_comercial: 2, numero: "OF-002" },
  ] }));
  vi.mocked(hooks.useCotizacionesVersiones).mockReturnValue(versiones);
  vi.mocked(hooks.useDashboardComercial).mockReturnValue(consulta({ importes_aceptados: { BOB: "500.00" } }));
  vi.mocked(hooks.useNegociaciones).mockReturnValue(consulta([
    { id: 20, solicitud: 2, turno: "cliente", situacion: "esperando", desde: new Date().toISOString(), vence: null, version: null, mia: false, ejecutivo: "Alejandra Cruz" },
  ]));
  render(<MemoryRouter><RequerimientosListPage /></MemoryRouter>);
}
const fila = (texto: string) => screen.getByText(texto).closest("tr") as HTMLElement;
const abrirMenu = (texto: string) => fireEvent.click(within(fila(texto)).getByRole("button", { name: /Más acciones/ }));
const pestaña = (nombre: RegExp) => screen.getByRole("button", { name: nombre });

describe("Lista de ofertas comerciales", () => {
  beforeEach(() => vi.clearAllMocks());

  it("abre el PDF aceptado de la propia oferta y lo bloquea en las demás", () => {
    preparar();
    abrirMenu("OF-002");
    expect(screen.getByRole("button", { name: /PDF/ })).toBeDisabled();
    fireEvent.keyDown(document, { key: "Escape" });
    abrirMenu("OF-001");
    fireEvent.click(screen.getByRole("button", { name: /PDF/ }));
    expect(cotizacionesVersionesApi.pdf).toHaveBeenCalledExactlyOnceWith(100);
  });

  it("muestra lo aceptado en una oferta confirmada", () => {
    preparar();
    const confirmada = within(fila("OF-001"));
    expect(confirmada.getByText(/· V1$/)).toBeInTheDocument();
    expect(confirmada.getByText(/Bs 500/)).toBeInTheDocument();
    expect(confirmada.getByText("07/01/2027")).toBeInTheDocument();
    expect(confirmada.queryByText(/Estimada/)).not.toBeInTheDocument();
  });

  it("muestra cliente completo, alias, código y plazo de entrega", () => {
    preparar();
    expect(within(fila("OF-001")).getByText("El Ceibo · Código 7001")).toBeInTheDocument();
    const otra = within(fila("OF-002"));
    expect(otra.getByText("Ana Quispe Mamani")).toBeInTheDocument();
    expect(otra.getByText("Ejecutivo: Alejandra Cruz")).toBeInTheDocument();
    expect(otra.getByText("Estimada · 15 días hábiles")).toBeInTheDocument();
    expect(otra.getByText(/USD 70/)).toBeInTheDocument();
    expect(screen.queryByText(/Validez/)).not.toBeInTheDocument();
  });

  it("dice qué sigue en las ofertas en curso", () => {
    preparar();
    expect(within(fila("OF-002")).getByText("Enviada hoy")).toBeInTheDocument();
  });

  it("las tarjetas cuentan todas las ofertas y filtran la lista", () => {
    preparar();
    expect(pestaña(/^Todas/)).toHaveTextContent("3");
    expect(pestaña(/^Recibidas/)).toHaveTextContent("1");
    expect(within(fila("REQ-003")).getByText("En viabilidad")).toBeInTheDocument();
    fireEvent.click(pestaña(/^Confirmada/));
    expect(screen.getByText("OF-001")).toBeInTheDocument();
    expect(screen.queryByText("OF-002")).not.toBeInTheDocument();
    fireEvent.click(pestaña(/^Rechazada/));
    fireEvent.click(screen.getByRole("button", { name: "Ver todas" }));
    expect(screen.getByText("OF-002")).toBeInTheDocument();
  });

  it("separa las ofertas en curso de las cerradas y tocar otra vez una tarjeta quita su filtro", () => {
    preparar();
    const enCurso = within(screen.getByRole("group", { name: "Ofertas en curso" }));
    expect(enCurso.getByText("En curso · 2")).toBeInTheDocument();
    // Una en dólares y otra sin precio: no se mezclan monedas.
    expect(enCurso.getAllByText(/^USD 70/).length).toBeGreaterThan(0);
    expect(within(screen.getByRole("group", { name: "Ofertas cerradas" })).getByRole("button", { name: /^Confirmada/ })).toHaveTextContent(/Bs 500/);
    fireEvent.click(pestaña(/^Esperando respuesta/));
    expect(pestaña(/^Esperando respuesta/)).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("OF-001")).not.toBeInTheDocument();
    fireEvent.click(pestaña(/^Esperando respuesta/));
    expect(screen.getByText("OF-001")).toBeInTheDocument();
    expect(pestaña(/^Todas/)).toHaveAttribute("aria-pressed", "true");
  });

  it("busca sin importar tildes ni mayúsculas", () => {
    preparar();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ána quispe" } });
    expect(screen.queryByText("OF-001")).not.toBeInTheDocument();
    expect(screen.getByText("OF-002")).toBeInTheDocument();
  });

  it("aplica los filtros desde la ventana y se quitan de uno en uno", () => {
    preparar();
    fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    fireEvent.change(screen.getByLabelText("Importe desde (Bs)"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Importe hasta (Bs)"), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    expect(screen.getByRole("alert")).toHaveTextContent("El máximo debe ser igual o mayor");
    fireEvent.change(screen.getByLabelText("Importe hasta (Bs)"), { target: { value: "900" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    expect(hooks.useSolicitudesComerciales).toHaveBeenLastCalledWith({ minimo_bs: "100", maximo_bs: "900" });
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtro Hasta Bs 900" }));
    expect(hooks.useSolicitudesComerciales).toHaveBeenLastCalledWith({ minimo_bs: "100" });
  });

  it("avisa cuando no cargan las versiones", () => {
    preparar({ versiones: consulta(undefined, { isError: true }) });
    expect(screen.getByRole("alert")).toHaveTextContent("importes y versiones");
  });
});
