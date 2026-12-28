import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import type { PedidoDetalleVista } from "@/features/comercial/comercial.types";

const reenviar = vi.hoisted(() => vi.fn());
vi.mock("../ordenes-trabajo.hooks", () => {
  const envio = (mutate: unknown) => ({ mutate, reset: vi.fn(), isPending: false, isError: false });
  return { useParametrosOT: vi.fn(), useRevisarOTComercialmente: () => envio(vi.fn()), useReenviarOT: () => envio(reenviar) };
});

import RevisionComercialOT from "./RevisionComercialOT";

const line = {
  tipo_aprobacion: null,
  ordenes_revision: [{ id: 20, numero: "OT-20", cantidad: 60, estado: "rechazada", observaciones: "Medida", editable: true, nota_produccion: "", motivo_reenvio: "" }],
} as unknown as PedidoDetalleVista;

it("el Jefe ve el motivo del rechazo y reenvía sin cambios explicando por qué", async () => {
  const user = userEvent.setup();
  render(<RevisionComercialOT line={line} canReview={false} ordenDestacada={null} onEditar={vi.fn()} />);
  expect(screen.getByText("Motivo del rechazo: Medida")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Reenviar sin cambios" }));
  const confirmar = screen.getByRole("button", { name: "Reenviar a la ejecutiva" });
  expect(confirmar).toBeDisabled();
  await user.type(screen.getByRole("textbox"), "Es la del pedido");
  await user.click(confirmar);
  expect(reenviar.mock.calls[0][0]).toEqual({ ordenId: 20, motivo: "Es la del pedido" });
});

it("la ejecutiva no ve las acciones del Jefe", () => {
  render(<RevisionComercialOT line={line} canReview ordenDestacada={null} />);
  expect(screen.queryByRole("button", { name: /Reenviar|Editar|Aprobar/ })).toBeNull();
});
