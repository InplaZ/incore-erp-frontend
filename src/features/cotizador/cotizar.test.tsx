import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";

import CotizadorPage from "./CotizadorPage";

const { post, get, evaluar } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), evaluar: vi.fn() }));
vi.mock("@/api/api.config", () => ({ api: { get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock("@/features/viabilidad/viabilidad.api", () => ({ viabilidadApi: { evaluarProducto: evaluar } }));

const TABLAS: Record<string, unknown[]> = {
  materiales: [{ id: 1, nombre: "Blanco", costo_por_kg: "26.49", tipo_material: "PEBD", categoria: "COLOR", activo: true }],
  tarifas: [{ id: 2, nombre: "1 a 2 colores", categoria_colores: "1", importe: "0", costo_por_kg: "2.15", activo: true }],
  margenes: [{ id: 3, nombre: "Cliente final", porcentaje: "25.00", activo: true }],
  parametros: [["mano_obra", "6.15"], ["costos_indirectos", "1.39"], ["factor_factura", "1.16"]].map(([codigo, valor], i) => ({ id: i + 10, codigo, nombre: codigo, valor, activo: true })),
};

beforeEach(() => {
  vi.clearAllMocks();
  get.mockImplementation((url: string) => Promise.resolve(Object.entries(TABLAS).find(([clave]) => url.includes(clave))?.[1] ?? []));
  post.mockResolvedValue({ peso_unitario_kg: "0.0092295", peso_total_kg: "184.590" });
});

const abrir = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><CotizadorPage /></MemoryRouter>
  </QueryClientProvider>,
);
const llenar = async () => {
  await screen.findByRole("option", { name: "Blanco" });
  for (const [casilla, valor] of [["Ancho abierto (cm)", "38"], ["Largo abierto (cm)", "44"], ["Espesor (µm)", "30"], ["Cantidad", "20000"]]) {
    fireEvent.change(screen.getByLabelText(casilla), { target: { value: valor } });
  }
};

it("dice si se puede y cuánto cuesta sin botón y sin guardar nada", async () => {
  evaluar.mockResolvedValue({ estado_global: "viable", viable_global: true, ruta: [], procesos_no_viables: [], resultados_por_proceso: {} });
  abrir();
  await llenar();
  // (26,49 + 6,15 + 1,39) × 1,25 × 184,59 kg
  await waitFor(() => expect(screen.getAllByText("Bs 7.852,00").length).toBeGreaterThan(0), { timeout: 3000 });
  expect(evaluar).toHaveBeenCalledWith(expect.objectContaining({ previsualizar: true }), expect.anything());
  expect(post.mock.calls.every(([url]) => url === "/comercial/cotizaciones/calcular-peso/")).toBe(true);

  fireEvent.click(screen.getByRole("button", { name: "Siguiente cliente" }));
  expect((screen.getByLabelText("Ancho abierto (cm)") as HTMLInputElement).value).toBe("");
});

it("si no se puede fabricar no muestra precio y ofrece pedir la revisión", async () => {
  evaluar.mockResolvedValue({ estado_global: "no_viable", viable_global: false, ruta: ["extrusion"], procesos_no_viables: ["extrusion"], resultados_por_proceso: {} });
  abrir();
  await llenar();
  expect(await screen.findByRole("button", { name: "Pedir revisión a Producción" }, { timeout: 3000 })).toBeDefined();
  expect(screen.queryByText(/^Bs \d/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Crear oferta comercial" })).toBeNull();
});

it("el descuento no acepta letras ni negativos, y uno mal escrito no deja crear la oferta", async () => {
  evaluar.mockResolvedValue({ estado_global: "viable", viable_global: true, ruta: [], procesos_no_viables: [], resultados_por_proceso: {} });
  get.mockImplementation((url: string) => Promise.resolve(url.includes("categorias") ? [{ id: 9, nombre: "Bolsas", activo: true }] : Object.entries(TABLAS).find(([clave]) => url.includes(clave))?.[1] ?? []));
  abrir();
  await llenar();
  const crear = await screen.findByRole<HTMLButtonElement>("button", { name: "Crear oferta comercial" }, { timeout: 3000 });
  await waitFor(() => expect(crear.disabled).toBe(false));
  const casilla = screen.getByLabelText<HTMLInputElement>("En Bs");
  const escribir = (valor: string) => fireEvent.change(casilla, { target: { value: valor } });
  escribir("sadsadasd");
  expect(casilla.value).toBe("");
  escribir("-100");
  expect(casilla.value).toBe("100");
  for (const malo of ["1,2,3", "99999"]) {
    escribir(malo);
    expect(crear.disabled).toBe(true);
    expect(screen.getByText(/Corrígelo o bórralo/)).toBeDefined();
  }
  escribir("100");
  expect(crear.disabled).toBe(false);
});
