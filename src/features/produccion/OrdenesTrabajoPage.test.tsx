import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mutate, auth } = vi.hoisted(() => ({
  mutate: vi.fn(),
  auth: { roles: [] as { name: string }[], canReview: true, sinOrden: 0 },
}));

vi.mock("@/app/store/auth.store", () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ roles: auth.roles, hasPermission: () => auth.canReview }),
}));
vi.mock("./OrdenTrabajoFormulario", () => ({ default: () => null }));
vi.mock("./ordenes-trabajo.hooks", () => ({
  useParametrosOT: () => ({
    data: { extrusion: { id: 1, material: "PEBD", micraje: "40.00" }, flexografia: null, confeccion: null },
    isLoading: false,
    isError: false,
  }),
  useReenviarOT: () => ({ mutate, reset: vi.fn(), isPending: false, isError: false }),
  useRevisarOTComercialmente: () => ({ mutate, reset: vi.fn(), isPending: false, isError: false }),
  usePedidosHabilitadosParaOT: () => ({
    data: [
      {
        pedido: { id: 1, numero: "PED-1", cliente_nombre: "Panadería Sol", puede_gestionar: true, fecha_entrega_comprometida: "2026-12-30", entrega: { dias: 1, riesgo: "riesgo_critico" } },
        detalle: {
          detalles: [
            { id: 6, cantidad: 1200, cantidad_sin_orden: auth.sinOrden, unidad_comercial: "unidad", peso_kg: "26.83",
              producto_version: { nombre: "BLS PEBD LILA 45X45X60", codigo: "123472", material: "PEBD", micraje: "45.00", capas: "monocapa", impresion: false } },
            {
              id: 7,
              cantidad: 100,
              cantidad_sin_orden: auth.sinOrden,
              unidad_comercial: "kg",
              produccion_asociada: true,
              orden_produccion_id: 20,
              tipo_aprobacion: "homologado",
              ordenes_revision: [
                { id: 20, numero: "OT-20", cantidad: 60, estado: "pendiente", observaciones: "", editable: true, nota_produccion: "Usar bobina madre", motivo_reenvio: "",
                  modificados: [{ area: "Extrusión", campo: "Material", anterior: "PEBD", nuevo: "PEAD", motivo: "" }],
                  completados: [{ area: "Flexografía", campo: "Solvente", anterior: "", nuevo: "S-1", motivo: "" }],
                  correcciones: [{ area: "Extrusión", campo: "Micraje", anterior: "35", nuevo: "40", motivo: "Error de carga" }] },
                { id: 21, numero: "OT-21", cantidad: 40, estado: "aceptada", observaciones: "", editable: true, nota_produccion: "", motivo_reenvio: "", modificados: [], completados: [], correcciones: [] },
                { id: 22, numero: "OT-22", cantidad: 5, estado: "rechazada", observaciones: "Otro color", editable: true, nota_produccion: "", motivo_reenvio: "", modificados: [], completados: [], correcciones: [] },
              ],
            },
          ],
        },
      },
    ],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
}));

import OrdenesTrabajoPage from "./OrdenesTrabajoPage";

const renderPage = (ruta = "/produccion/ordenes-trabajo?orden=20") =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <OrdenesTrabajoPage />
    </MemoryRouter>,
  );

const fila = (numero: string) => screen.getByRole("button", { name: numero }).closest("tr")!;

describe("OrdenesTrabajoPage", () => {
  beforeEach(() => {
    mutate.mockClear();
    auth.roles = [{ name: "Ejecutivo Comercial" }];
    auth.canReview = true;
    auth.sinOrden = 0;
  });

  it("muestra al Jefe el estado sin botones de aprobación", () => {
    auth.roles = [{ name: "Jefe de Producción" }];
    auth.canReview = false;
    renderPage();
    expect(within(fila("OT-20")).getByText("Editar parámetros")).toBeInTheDocument();
    expect(within(fila("OT-21")).getByText("Corregir error")).toBeInTheDocument();
    expect(within(fila("OT-20")).getByText("Por aprobar")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();
  });

  it("la ejecutiva consulta: la aprobación está en Pedidos comerciales", () => {
    renderPage();
    expect(screen.getByText(/las aprueba en Pedidos comerciales/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();
  });

  it("un producto con una parte sin OT sigue pendiente para el Jefe", () => {
    auth.roles = [{ name: "Jefe de Producción" }];
    auth.sinOrden = 25;
    renderPage("/produccion/ordenes-trabajo");
    expect(screen.getByText("Falta OT para 25 kg")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Revisar datos técnicos" })).toHaveLength(2);
  });

  it("numera los productos del pedido y muestra cantidades, datos y entrega", () => {
    auth.roles = [{ name: "Jefe de Producción" }];
    auth.sinOrden = 25;
    renderPage("/produccion/ordenes-trabajo");
    expect(screen.getByText("2 productos pendientes de OT")).toBeInTheDocument();
    expect(screen.getByLabelText("Producto 1")).toHaveTextContent("1");
    expect(screen.getByLabelText("Producto 2")).toHaveTextContent("2");
    expect(screen.getByText(/^1.?200 bolsas$/)).toBeInTheDocument();
    expect(screen.getByText("PEBD · 45 micras · Monocapa · Sin impresión")).toBeInTheDocument();
    expect(screen.getByText("Mañana")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Riesgo crítico/ })).toBeInTheDocument();
  });

  it("desde un aviso abre la tabla con el detalle de esa orden", () => {
    auth.roles = [{ name: "Jefe de Producción" }];
    renderPage();
    expect(screen.getByRole("tab", { name: /OT generadas/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "OT-20" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Usar bobina madre/)).toBeInTheDocument();
  });

  it("pone primero las rechazadas con su motivo y filtra por estado y por texto", () => {
    auth.roles = [{ name: "Jefe de Producción" }];
    renderPage("/produccion/ordenes-trabajo");
    fireEvent.click(screen.getByRole("tab", { name: /OT generadas \(3\)/ }));
    const numeros = () => screen.getAllByRole("button", { name: /^OT-/ }).map((boton) => boton.textContent);
    expect(numeros()).toEqual(["OT-22", "OT-20", "OT-21"]);
    expect(screen.getByText("Motivo: Otro color")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aprobadas (1)" }));
    expect(numeros()).toEqual(["OT-21"]);
    fireEvent.click(screen.getByRole("button", { name: "Todas (3)" }));
    fireEvent.change(screen.getByLabelText("Buscar OT"), { target: { value: "ot-20" } });
    expect(numeros()).toEqual(["OT-20"]);
  });

  it("reenvía una rechazada sin cambios desde su fila", () => {
    auth.roles = [{ name: "Jefe de Producción" }];
    renderPage("/produccion/ordenes-trabajo");
    fireEvent.click(screen.getByRole("tab", { name: /OT generadas/ }));
    fireEvent.click(within(fila("OT-22")).getByRole("button", { name: "Reenviar sin cambios" }));
    fireEvent.change(screen.getByLabelText(/Por qué no hace falta/), { target: { value: "Es el del pedido" } });
    fireEvent.click(screen.getByRole("button", { name: "Reenviar a la ejecutiva" }));
    expect(mutate.mock.calls[0][0]).toEqual({ ordenId: 22, motivo: "Es el del pedido" });
  });
});
