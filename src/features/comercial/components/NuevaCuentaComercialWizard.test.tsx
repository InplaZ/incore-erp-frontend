import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const crear = vi.fn();
vi.mock("../comercial.hooks", () => ({
  useCreateCuentaCRM: () => ({ mutateAsync: crear, isPending: false, isError: false }),
  useCuentasComerciales: () => ({
    data: [{
      id: 4, tipo_persona: "juridica", nombre_comercial: "IND. VENADO", razon_social: "Venado S.A.", alias: "", estado: "prospecto",
      documento_identidad: "nit", numero_documento: "1020304050", complemento_documento: "", ejecutivo_nombre: "Alejandra Cruz",
    }],
  }),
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
    render(<MemoryRouter><NuevaCuentaComercialWizard open onClose={vi.fn()} onSuccess={vi.fn()} /></MemoryRouter>);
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

  it("avisa si el nombre se parece a otro cliente, sin impedir seguir", () => {
    escribir("Nombre comercial *", "Industrias");
    expect(screen.queryByText(/¿Ya está registrado/)).toBeNull();
    escribir("Nombre comercial *", "Venado S.R.L.");
    expect(screen.getByRole("status").textContent).toMatch(/IND. VENADO · NIT 1020304050 · a cargo de Alejandra Cruz/);
    pulsar(/Siguiente/);
    expect(screen.getByRole("button", { name: "Agregar persona" })).toBeTruthy();
  });

  it("no deja seguir si el documento ya es de otro cliente", () => {
    escribir("Nombre comercial *", "Otra empresa");
    escribir(documento, "1020304050");
    expect(screen.getByText(/Este documento ya es de/).textContent).toMatch(/IND. VENADO/);
    const ficha = screen.getByRole("link", { name: "Abrir ficha" });
    expect(ficha.getAttribute("href")).toBe("/clientes/4");
    expect(ficha.getAttribute("target")).toBeNull();
    pulsar(/Siguiente/);
    expect(screen.getByRole("alert").textContent).toMatch(/Ya existe un cliente con este documento: IND. VENADO/);
    expect(screen.queryByRole("button", { name: "Agregar persona" })).toBeNull();
    escribir(documento, "1020304051");
    pulsar(/Siguiente/);
    expect(screen.getByRole("button", { name: "Agregar persona" })).toBeTruthy();
  });

  it("sin persona de contacto guarda los datos generales de la empresa", async () => {
    escribir("Nombre comercial *", "Panadería Sol");
    pulsar(/Siguiente/);
    escribir("Teléfono general", "2281898");
    pulsar(/Siguiente/);
    expect(screen.getAllByRole("alert")[0].textContent).toMatch(/código de área/);
    escribir("Teléfono general", "22281898");
    escribir("Correo general", "ventas@sol.bo");
    pulsar(/Siguiente/);
    pulsar("Crear cliente");
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0]).toMatchObject({ cuenta: { telefono: "+591 22281898", correo: "ventas@sol.bo" }, contactos: [] });
  });

  it("registra a una persona natural con su nombre y CI", async () => {
    escribir("Nombre comercial *", "Se descarta");
    fireEvent.click(campo("Persona"));
    pulsar(/Siguiente/);
    expect(screen.getByRole("alert").textContent).toBe("Ingresa los nombres del cliente.");
    escribir("Nombres *", "Rosa");
    escribir("Apellido paterno", "Mamani");
    escribir(documento, "1234567");
    pulsar(/Siguiente/);
    pulsar(/Siguiente/);
    pulsar("Crear cliente");
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0].cuenta).toMatchObject({
      tipo_persona: "natural", nombres: "Rosa", apellido_paterno: "Mamani", nombre_comercial: "",
      documento_identidad: "ci", numero_documento: "1234567", etapa_crm: "contacto",
    });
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
    pulsar("Crear cliente");
    expect(screen.getByRole("alert").textContent).toBe("Dirección 1: Falta completar el alias del lugar.");
    expect(screen.getByText("Escribe cómo identificas este lugar.")).toBeTruthy();
    expect(document.activeElement).toBe(campo("Alias del lugar *"));
    expect(crear).not.toHaveBeenCalled();
    escribir("Alias del lugar *", "Planta");
    pulsar("Crear cliente");
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0].ubicaciones[0]).toMatchObject({ alias: "Planta", ciudad: "El Alto", departamento: "LP" });
  });

  it("guarda el teléfono con su código y deja los datos opcionales vacíos", async () => {
    irAPersonas();
    escribir("Teléfono", "70000000");
    pulsar(/Siguiente/);
    pulsar("Crear cliente");
    await waitFor(() => expect(crear).toHaveBeenCalledOnce());
    expect(crear.mock.calls[0][0]).toMatchObject({
      cuenta: { numero_documento: "", complemento_documento: "" },
      contactos: [{ telefono: "+591 70000000", correo: "" }],
    });
  });
});
