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

it("muestra el diseño que confirmó el cliente", async () => {
  const diseno = { nombre_cara_a: "Los Castores", nombre_cara_b: "", comentario: "Pantone 1665 C", archivos: ["http://x/media/a.png", "http://x/media/b.pdf"] };
  render(<RevisionComercialOT line={{ ...line, diseno }} canReview ordenDestacada={null} />);
  const seccion = screen.getByRole("region", { name: "Diseño del cliente" });
  expect(seccion).toHaveTextContent("Diseño cara ALos Castores");
  expect(seccion).toHaveTextContent("Pantone 1665 C");
  expect(screen.getByTitle("Ver el diseño")).toHaveAttribute("href", "http://x/media/b.pdf");
  await userEvent.click(screen.getByRole("button", { name: "Ampliar diseño" }));
  expect(screen.getAllByRole("img", { name: "Diseño de referencia" })).toHaveLength(2);
});

it("la ejecutiva no ve las acciones del Jefe", () => {
  render(<RevisionComercialOT line={line} canReview ordenDestacada={null} />);
  expect(screen.queryByRole("button", { name: /Reenviar|Editar|Aprobar/ })).toBeNull();
});
