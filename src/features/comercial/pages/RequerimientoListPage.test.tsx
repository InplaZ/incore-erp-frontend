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
  render(<MemoryRouter><RequerimientosListPage /></MemoryRouter>);
}
const fila = (texto: string) => screen.getByText(texto).closest(".grid") as HTMLElement;

describe("Lista de ofertas comerciales", () => {
  beforeEach(() => vi.clearAllMocks());

  it("abre el PDF aceptado de la propia oferta y lo bloquea en las demás", () => {
    preparar();
    expect(within(fila("OF-002")).getByRole("button", { name: /PDF/ })).toBeDisabled();
    fireEvent.click(within(fila("OF-001")).getByRole("button", { name: /PDF/ }));
    expect(cotizacionesVersionesApi.pdf).toHaveBeenCalledExactlyOnceWith(100);
  });

  it("muestra lo aceptado en una oferta confirmada", () => {
    preparar();
    const confirmada = within(fila("OF-001"));
    expect(confirmada.getByText("V01")).toBeInTheDocument();
    expect(confirmada.getByText(/Bs 500/)).toBeInTheDocument();
    expect(confirmada.getByText("07/01/2027")).toBeInTheDocument();
    expect(confirmada.queryByText("Estimada")).not.toBeInTheDocument();
  });

  it("muestra cliente completo, alias, código y plazo de entrega", () => {
    preparar();
    expect(within(fila("OF-001")).getByText("El Ceibo")).toBeInTheDocument();
    expect(within(fila("OF-001")).getByText("Código: 7001")).toBeInTheDocument();
    const otra = within(fila("OF-002"));
    expect(otra.getByText("Ana Quispe Mamani")).toBeInTheDocument();
    expect(otra.getByText("Sin código de cliente")).toBeInTheDocument();
    expect(otra.getByText("15 días hábiles")).toBeInTheDocument();
    expect(otra.getByText(/USD 70/)).toBeInTheDocument();
    expect(screen.queryByText(/Validez/)).not.toBeInTheDocument();
  });

  it("las tarjetas suman todas las ofertas y la fila conserva el estado exacto", () => {
    preparar();
    const tarjeta = screen.getByText("Recibidas / en viabilidad").closest(".rounded-xl") as HTMLElement;
    expect(within(tarjeta).getByText("1")).toBeInTheDocument();
    expect(within(fila("REQ-003")).getByText("En viabilidad")).toBeInTheDocument();
    expect(screen.queryByText("Vencida")).not.toBeInTheDocument();
  });

  it("avisa cuando no cargan las versiones", () => {
    preparar({ versiones: consulta(undefined, { isError: true }) });
    expect(screen.getByRole("alert")).toHaveTextContent("importes y versiones");
  });
});
