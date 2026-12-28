import { render, screen } from "@testing-library/react";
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
        pedido: { id: 1, numero: "PED-1", cliente_nombre: "Panadería Sol", puede_gestionar: true },
        detalle: {
          detalles: [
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

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/produccion/ordenes-trabajo?orden=20"]}>
      <OrdenesTrabajoPage />
    </MemoryRouter>,
  );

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
    expect(screen.getByText("Editar parámetros")).toBeInTheDocument();
    expect(screen.getByText("Corregir error")).toBeInTheDocument();
    expect(screen.getByText("Por aprobar")).toBeInTheDocument();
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
    renderPage();
    expect(screen.getByText("Falta OT para 25 kg")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Revisar datos técnicos" })).toBeInTheDocument();
  });
});
