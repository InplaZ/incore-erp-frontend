import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const confirmar = vi.fn();
let ejecutivo: string | null = null;

const pedido = {
  id: 7, numero: "PED-7", cliente_nombre: "Cliente", cliente_alias: "", cotizacion_numero: "COT-1", version_numero: 1,
  fecha_pedido: "2026-12-24T10:00:00Z", fecha_entrega_comprometida: null, subtotal: "10", anticipo_recibido: "0",
  moneda: "BOB", estado: "borrador", estado_revision_tecnica: null, productos_count: 1,
  puede_gestionar: true, puede_confirmar_comercialmente: true,
};

vi.mock("../comercial.hooks", () => ({
  useConfirmarPedido: () => ({ mutateAsync: confirmar, isPending: false }),
  usePedidos: () => ({ data: { count: 1, results: [pedido] }, isLoading: false, isError: false }),
  useResumenPedidos: () => ({ data: undefined, isLoading: true, isError: false }),
  usePedidoConDetalles: () => ({
    data: {
      pedido: {
        ...pedido,
        cuenta_comercial: { id: 1, razon_social: "", nombre: "Cliente", alias: "", ejecutivo_nombre: ejecutivo },
        cotizacion_version: { id: 1, version: 1, cotizacion_numero: "COT-1", moneda: "BOB", precio_total: "10" },
        version_cotizacion_vigente: null,
      },
      detalles: [{ id: 1, cantidad: 1, unidad_comercial: "unidad", peso_kg: 1, precio_unitario: 10, precio_total: 10, observaciones: "", especificacion_snapshot: null, producto_version: null, especificacion_producto_solicitado_version: null }],
      cantidad_detalles: 1, historial_versiones: [],
    },
    isLoading: false, isError: false,
  }),
}));
vi.mock("@/app/store/auth.store", () => {
  const estado = { user: { first_name: "Maria", last_name: "Lopez", username: "maria" }, hasPermission: () => true };
  return { useAuthStore: (selector: (valor: typeof estado) => unknown) => selector(estado) };
});

vi.mock("@/features/reclamos/components/ReclamoModal", () => ({
  default: ({ clienteInicial, pedidoInicial }: { clienteInicial: number; pedidoInicial: { id: number; numero: string } }) => <p>Reclamo del cliente {clienteInicial}, pedido {pedidoInicial.numero}</p>,
}));

import PedidoPage from "./PedidoPage";

const abrir = () => {
  render(<MemoryRouter><PedidoPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
};

describe("Confirmar pedido", () => {
  beforeEach(() => { confirmar.mockReset(); ejecutivo = null; });
  afterEach(cleanup);

  it("muestra la ejecutiva del cliente y no a quien tiene la sesión abierta", () => {
    ejecutivo = "Ana Rojas";
    abrir();
    expect(screen.getByText("Ana Rojas")).toBeTruthy();
    expect(screen.getByText("Maria Lopez")).toBeTruthy();
    expect(screen.queryByText(/no tiene ejecutiva asignada/)).toBeNull();
  });

  it("avisa que el cliente no tiene responsable y que quedó asignado al confirmar", async () => {
    confirmar.mockResolvedValue({ exito: true, estado: "confirmado", cliente_asignado: true, notificacion_jefe_produccion_enviada: true, notificacion_almacenes_enviada: false });
    abrir();
    expect(screen.getByText("Sin asignar")).toBeTruthy();
    expect(screen.getByText(/no tiene ejecutiva asignada/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
    await waitFor(() => expect(screen.getByText(/quedó asignado a ti/)).toBeTruthy());
    expect(screen.getByText(/se notificó al Jefe de Producción para/)).toBeTruthy();
    expect(screen.queryByText(/Almacenes/)).toBeNull();
  });

  it("advierte si no hay un Jefe de Producción a quien avisar", async () => {
    ejecutivo = "Maria Lopez";
    confirmar.mockResolvedValue({ exito: true, estado: "confirmado", cliente_asignado: false, notificacion_jefe_produccion_enviada: false, notificacion_almacenes_enviada: false });
    abrir();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
    await waitFor(() => expect(screen.getByText(/no se notificó al Jefe de Producción/)).toBeTruthy());
    expect(screen.queryByText(/quedó asignado a ti/)).toBeNull();
  });
});

it("desde el detalle se registra un reclamo con el cliente y el pedido ya elegidos", () => {
  render(<MemoryRouter><PedidoPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Ver" }));
  fireEvent.click(screen.getByRole("button", { name: "Registrar reclamo" }));
  expect(screen.getByText("Reclamo del cliente 1, pedido PED-7")).toBeTruthy();
  cleanup();
});
