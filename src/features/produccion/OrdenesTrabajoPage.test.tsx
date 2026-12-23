import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mutate, auth } = vi.hoisted(() => ({
  mutate: vi.fn(),
  auth: { roles: [] as { name: string }[], canReview: true, asignado: true },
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
  useRevisarOTComercialmente: () => ({ mutate, reset: vi.fn(), isPending: false, isError: false }),
  usePedidosHabilitadosParaOT: () => ({
    data: [
      {
        pedido: { id: 1, numero: "PED-1", cliente_nombre: "Panadería Sol", puede_gestionar: auth.asignado },
        detalle: {
          detalles: [
            {
              id: 7,
              cantidad: 100,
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
    auth.asignado = true;
  });

  it("no deja revisar la OT de un cliente de otro ejecutivo", () => {
    auth.asignado = false;
    renderPage();
    expect(screen.getByText("Pendiente de Comercial")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aceptar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rechazar" })).toBeNull();
  });

  it("permite a la ejecutiva aceptar solo la OT pendiente", async () => {
    renderPage();
    expect(screen.queryByText("Editar parámetros")).toBeNull();
    expect(screen.queryByText("Corregir error")).toBeNull();
    // La orden de la notificación muestra sus datos y qué se corrigió.
    expect(screen.getByText("PEBD")).toBeInTheDocument();
    const cambios = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(cambios).toEqual([
      "Extrusión · Micraje: 35 → 40 (Error de carga)",
      "Extrusión · Material: PEBD → PEAD",
      "Flexografía · Solvente: S-1",
    ]);
    // La que no cambió lo dice.
    expect(screen.getAllByText("Sin cambios respecto a lo confirmado por el cliente.")).toHaveLength(1);
    expect(screen.getByText(/Usar bobina madre/)).toBeInTheDocument();
    expect(screen.queryByText("Pedidos con productos pendientes")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Aceptar" })).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Aceptar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar aceptación" }));
    expect(mutate.mock.calls[0][0]).toEqual({ ordenId: 20, decision: "aceptar", observaciones: "" });
  });

  it("exige un motivo para rechazar", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    const confirmar = screen.getByRole("button", { name: "Confirmar rechazo" });
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox"), "Medida equivocada");
    await userEvent.click(confirmar);
    expect(mutate.mock.calls[0][0].observaciones).toBe("Medida equivocada");
  });

  it("muestra al Jefe el estado sin botones de aprobación", () => {
    auth.roles = [{ name: "Jefe de Producción" }];
    auth.canReview = false;
    renderPage();
    expect(screen.getByText("Editar parámetros")).toBeInTheDocument();
    expect(screen.getByText("Corregir error")).toBeInTheDocument();
    expect(screen.getByText("Pendiente de Comercial")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aceptar" })).toBeNull();
  });
});
