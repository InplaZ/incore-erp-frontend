import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cotizacionesVersionesApi } from "../../comercial.api";
import VistaOferta from "./VistaOferta";

vi.mock("../../comercial.api", () => ({ cotizacionesVersionesApi: { imagen: vi.fn(), pdf: vi.fn() } }));

const datos = { versionId: 7, titulo: "Oferta OF-0045 · V01", nombreArchivo: "OF-0045-V1", editable: true, onClose: vi.fn() };

describe("VistaOferta", () => {
  const copiar = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    copiar.mockResolvedValue(undefined);
    vi.mocked(cotizacionesVersionesApi.imagen).mockResolvedValue(new Blob(["x"], { type: "image/png" }));
    URL.createObjectURL = vi.fn(() => "blob:oferta");
    URL.revokeObjectURL = vi.fn();
    vi.stubGlobal("ClipboardItem", class {});
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { write: copiar } });
  });

  it("muestra la oferta, la copia y después permite registrar el envío", async () => {
    const onRegistrar = vi.fn();
    render(<VistaOferta {...datos} onRegistrar={onRegistrar} />);
    expect(await screen.findByRole("img", { name: "Oferta para el cliente" })).toHaveAttribute("src", "blob:oferta");
    fireEvent.click(screen.getByRole("button", { name: "Copiar imagen" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Imagen copiada"));
    expect(copiar).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Registrar envío" }));
    expect(onRegistrar).toHaveBeenCalledOnce();
  });

  it("sin permiso para copiar deja descargar, y con un bloqueo no registra el envío", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    render(<VistaOferta {...datos} bloqueo="Falta la aprobación de Producción" />);
    await screen.findByRole("img");
    expect(screen.queryByRole("button", { name: "Copiar imagen" })).toBeNull();
    expect(screen.getByRole("button", { name: "Descargar imagen" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Registrar envío" })).toBeNull();
    expect(screen.getByText(/Falta la aprobación/)).toBeInTheDocument();
  });

  it("avisa si no se pudo generar", async () => {
    vi.mocked(cotizacionesVersionesApi.imagen).mockRejectedValue(new Error("x"));
    render(<VistaOferta {...datos} />);
    expect(await screen.findByText(/No se pudo mostrar la oferta/)).toBeInTheDocument();
  });
});
