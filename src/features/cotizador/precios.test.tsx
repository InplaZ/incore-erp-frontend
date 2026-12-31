import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TarifaImpresion } from "./cotizador.types";
import CambiarPrecioModal, { type PrecioEditable } from "./components/CambiarPrecioModal";
import TarifaImpresionModal from "./components/TarifaImpresionModal";

const { cambiar, registrar, actualizar } = vi.hoisted(() => ({ cambiar: vi.fn(), registrar: vi.fn(), actualizar: vi.fn() }));
vi.mock("./cotizador.hooks", async (original) => ({
  ...(await original<object>()),
  useCambiarPrecio: () => ({ mutateAsync: cambiar, isPending: false, reset: vi.fn() }),
  useRegistrarSoloUna: () => ({ mutateAsync: registrar, isPending: false, reset: vi.fn() }),
  useTarifasImpresion: () => ({ data: [] }),
  useCreateTarifaImpresion: () => ({ mutateAsync: vi.fn(), mutate: vi.fn(), isPending: false, reset: vi.fn() }),
  useUpdateTarifaImpresion: () => ({ mutateAsync: actualizar, mutate: actualizar, isPending: false, reset: vi.fn() }),
  useRefrescarPrecios: () => vi.fn(),
}));

const MANO: PrecioEditable = { tipo: "parametro", id: 7, nombre: "Mano de obra", valor: "6.1500", soloAqui: "mano_obra" };
const boton = (nombre: string) => screen.getByRole("button", { name: nombre });
const escribir = (valor: string) => fireEvent.change(screen.getByLabelText("Valor nuevo"), { target: { value: valor } });

beforeEach(() => { vi.clearAllMocks(); [cambiar, registrar, actualizar].forEach((f) => f.mockResolvedValue({})); });

describe("cambiar un precio", () => {
  it("solo para esta cotización: queda registrado y no cambia el general", async () => {
    const soloAqui = vi.fn();
    render(<CambiarPrecioModal precio={MANO} onSoloAqui={soloAqui} onClose={vi.fn()} />);
    escribir("7,5");
    fireEvent.click(boton("Solo para esta cotización"));
    await waitFor(() => expect(soloAqui).toHaveBeenCalledWith("mano_obra", "7.5"));
    expect(registrar).toHaveBeenCalledWith({ codigo: "mano_obra", valor: "7.5" });
    expect(cambiar).not.toHaveBeenCalled();
  });
  it("para todas: cambia el precio general", async () => {
    render(<CambiarPrecioModal precio={MANO} onSoloAqui={vi.fn()} onClose={vi.fn()} />);
    escribir("7,5");
    fireEvent.click(boton("Para todas desde hoy"));
    await waitFor(() => expect(cambiar).toHaveBeenCalledWith({ tipo: "parametro", id: 7, valor: "7.5" }));
    expect(registrar).not.toHaveBeenCalled();
  });
  it("un material solo se cambia para todas", () => {
    render(<CambiarPrecioModal precio={{ tipo: "material", id: 1, nombre: "Blanco", valor: "26.49" }} onSoloAqui={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Solo para esta cotización" })).toBeNull();
  });
  it.each(["0", "-2", "abc", ""])("no acepta «%s»", async (valor) => {
    render(<CambiarPrecioModal precio={MANO} onSoloAqui={vi.fn()} onClose={vi.fn()} />);
    escribir(valor);
    fireEvent.click(boton("Para todas desde hoy"));
    expect(await screen.findByText("Escribe un número mayor que cero.")).toBeDefined();
    expect(cambiar).not.toHaveBeenCalled();
  });
});

it("editar una tarifa de impresión guarda el costo que se cobra", async () => {
  const tarifa = { id: 3, nombre: "3 colores", categoria_colores: "3", importe: "1.00", costo_por_kg: "5.27", activo: true, orden: 1 } as TarifaImpresion;
  render(<TarifaImpresionModal open tarifa={tarifa} onClose={vi.fn()} onSuccess={vi.fn()} />);
  fireEvent.change(screen.getByLabelText(/Costo por kilo y por cara/), { target: { value: "5.40" } });
  fireEvent.click(boton("Guardar cambios"));
  await waitFor(() => expect(actualizar).toHaveBeenCalledWith({ id: 3, data: expect.objectContaining({ costo_por_kg: "5.40" }) }));
});
