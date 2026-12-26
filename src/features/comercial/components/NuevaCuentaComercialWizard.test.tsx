import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const crear = vi.fn();
vi.mock("../comercial.hooks", () => ({
  useCreateCuentaCRM: () => ({ mutateAsync: crear, isPending: false, isError: false }),
}));

import NuevaCuentaComercialWizard from "./NuevaCuentaComercialWizard";

const campo = (nombre: string | RegExp) => screen.getByLabelText(nombre) as HTMLInputElement;
const escribir = (nombre: string | RegExp, value: string) => fireEvent.change(campo(nombre), { target: { value } });
const pulsar = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const documento = /^Número de documento/;
const codigo = /^Código de país/;

const irAPersonas = () => {
  escribir("Nombre comercial *", "Panadería Sol");
  pulsar(/Siguiente/);
  pulsar("Agregar persona");
  escribir("Nombres *", "Ana");
};

describe("Nuevo cliente", () => {
  beforeEach(() => {
    crear.mockReset().mockResolvedValue({ cuenta: { id: 7 } });
    render(<NuevaCuentaComercialWizard open onClose={vi.fn()} onSuccess={vi.fn()} />);
  });
  afterEach(cleanup);

  it("avisa y no agrega el número 13 del documento", () => {
    escribir(documento, "123456789012");
    expect(screen.queryByRole("alert")).toBeNull();
    escribir(documento, "1234567890123");
    expect(campo(documento).value).toBe("123456789012");
    expect(screen.getByRole("alert").textContent).toMatch(/Máximo 12 números/);
    escribir(documento, "12345678901");
    expect(screen.queryByRole("alert")).toBeNull();
    escribir(documento, "12345678901A");
    expect(screen.getByRole("alert").textContent).toMatch(/Solo se permiten números/);
  });

  it("muestra el error arriba de los campos y lo quita al corregir", () => {
    pulsar(/Siguiente/);
    const aviso = screen.getByText("Ingresa el nombre comercial.");
    expect(aviso.compareDocumentPosition(campo("Tipo de documento")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    escribir("Nombre comercial *", "Panadería Sol");
    expect(screen.queryByText("Ingresa el nombre comercial.")).toBeNull();
  });

  it("muestra el complemento solo para CI", () => {
    expect(screen.queryByLabelText("Complemento")).toBeNull();
    fireEvent.change(campo("Tipo de documento"), { target: { value: "ci" } });
    escribir("Complemento", "1b");
    expect(campo("Complemento").value).toBe("1B");
    fireEvent.change(campo("Tipo de documento"), { target: { value: "nit" } });
    fireEvent.change(campo("Tipo de documento"), { target: { value: "ci" } });
    expect(campo("Complemento").value).toBe("");
  });

  it("limita el teléfono según el país", () => {
    irAPersonas();
    escribir("Teléfono", "70000000");
    escribir("Teléfono", "700000001");
    expect(campo("Teléfono").value).toBe("70000000");
    expect(screen.getByRole("alert").textContent).toMatch(/Bolivia: máximo 8 números/);

    fireEvent.change(campo(codigo), { target: { value: "56" } });
    expect(screen.getByRole("alert").textContent).toMatch(/Chile debe tener 9 números; tiene 8/);
    pulsar(/Siguiente/);
    expect(screen.getByText(/^Persona 1: El teléfono de Chile/)).toBeTruthy();
    escribir("Teléfono", "912345678");
    pulsar(/Siguiente/);
    expect(screen.getByText("Direcciones de entrega")).toBeTruthy();
  });

  it("reconoce el código al pegar y permite otro país", () => {
    irAPersonas();
    escribir("Teléfono", "+54 11 1234-5678");
    expect(campo(codigo).value).toBe("54");
    expect(campo("Teléfono").value).toBe("1112345678");
    escribir("Teléfono", "");
    fireEvent.change(campo(codigo), { target: { value: "otro" } });
    escribir("Teléfono", "81312345678");
    expect(campo(codigo).value).toBe("otro");
    expect(campo("Teléfono").value).toBe("81312345678");
  });

  it("no avanza con un correo inválido", () => {
    irAPersonas();
    escribir("Correo", "ana.empresa.com");
    fireEvent.blur(campo("Correo"));
    expect(screen.getByRole("alert").textContent).toMatch(/falta el arroba/);
    pulsar(/Siguiente/);
    expect(screen.queryByText("Direcciones de entrega")).toBeNull();
    escribir("Correo", "ana@empresa");
    expect(screen.getAllByRole("alert")[0].textContent).toMatch(/no es válido/);
    escribir("Correo", "ana@empresa.com.bo");
    pulsar(/Siguiente/);
    expect(screen.getByText("Direcciones de entrega")).toBeTruthy();
  });

  it("completa el departamento al escribir una ciudad conocida", () => {
    irAPersonas();
    pulsar(/Siguiente/);
    pulsar("Agregar dirección");
    escribir("Ciudad", "Montero");
    expect(campo("Departamento *").value).toBe("SC");
    escribir("Ciudad", "Comunidad nueva");
    expect(campo("Departamento *").value).toBe("SC");
  });

  it("dice qué falta en la ubicación y guarda al completarlo", async () => {
    irAPersonas();
    pulsar(/Siguiente/);
    pulsar("Agregar dirección");
    escribir("Ciudad", "El Alto");
    pulsar("Crear cuenta");
    expect(screen.getByRole("alert").textContent).toBe("Ubicación 1: Falta completar el alias del lugar.");
    expect(screen.getByText("Escribe cómo identificas este lugar.")).toBeTruthy();
    expect(document.activeElement).toBe(campo("Alias del lugar *"));
    expect(crear).not.toHaveBeenCalled();
    escribir("Alias del lugar *", "Planta");
    pulsar("Crear cuenta");
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0].ubicaciones[0]).toMatchObject({ alias: "Planta", ciudad: "El Alto", departamento: "LP" });
  });

  it("guarda el teléfono con su código y deja los datos opcionales vacíos", async () => {
    irAPersonas();
    escribir("Teléfono", "70000000");
    pulsar(/Siguiente/);
    pulsar("Crear cuenta");
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0]).toMatchObject({
      cuenta: { numero_documento: "", complemento_documento: "" },
      contactos: [{ telefono: "+591 70000000", correo: "" }],
    });
  });
});
