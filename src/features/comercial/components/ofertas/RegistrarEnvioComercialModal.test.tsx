import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { atajosRecordatorio, detalleDelEnvio } from "../../utils/entrega";
import RegistrarEnvioComercialModal from "./RegistrarEnvioComercialModal";

const mostrar = (cambios = {}) => {
  const acciones = {
    onClose: vi.fn(), onMedio: vi.fn(), onDetalle: vi.fn(), onArchivo: vi.fn(), onFileError: vi.fn(),
    onRecordatorio: vi.fn(), onFechaRecordatorio: vi.fn(), onHoraRecordatorio: vi.fn(), onConfirm: vi.fn(),
  };
  render(<RegistrarEnvioComercialModal open pending={false} medio="whatsapp" detalle="" archivo={null} recordatorio
    fechaRecordatorio="2027-01-01" horaRecordatorio="09:00" error="" {...acciones} {...cambios} />);
  return acciones;
};

describe("RegistrarEnvioComercialModal", () => {
  it("se confirma sin escribir el detalle", () => {
    const { onConfirm } = mostrar();
    expect(screen.getByText(/«Enviada por WhatsApp»/)).toBeTruthy();
    fireEvent.click(screen.getByText("Confirmar envío"));
    expect(onConfirm).toHaveBeenCalled();
  });
  it("con «Otro» hay que describir el envío", () => {
    mostrar({ medio: "otro" });
    expect((screen.getByText("Confirmar envío") as HTMLButtonElement).disabled).toBe(true);
  });
  it("un atajo cambia la fecha y la hora", () => {
    const { onFechaRecordatorio, onHoraRecordatorio } = mostrar();
    fireEvent.click(screen.getByText("Mañana"));
    expect(onFechaRecordatorio).toHaveBeenCalledWith(atajosRecordatorio()[1].fecha);
    expect(onHoraRecordatorio).toHaveBeenCalledWith("09:00");
  });
  it("avisa si el archivo no sirve", () => {
    const { onArchivo, onFileError } = mostrar();
    fireEvent.change(screen.getByLabelText(/Adjuntar comprobante/), { target: { files: [new File(["x"], "nota.txt")] } });
    expect(onArchivo).toHaveBeenCalledWith(null);
    expect(onFileError).toHaveBeenCalledWith("Adjunte un archivo PNG, JPG, WEBP o PDF.");
  });
  it("lo escrito manda sobre el texto automático y «En 2 horas» puede caer al día siguiente", () => {
    expect(detalleDelEnvio("email", " Confirmó recepción ")).toBe("Confirmó recepción");
    expect(atajosRecordatorio(new Date(2026, 11, 30, 23, 15))[0]).toEqual({ nombre: "En 2 horas", fecha: "2026-12-31", hora: "01:15" });
  });
});
