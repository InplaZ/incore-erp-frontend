import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CuentaComercial, DocumentoCuentaComercial } from "../comercial.types";

const aceptar = vi.fn();
const guardarCuenta = vi.fn();
const guardarContrato = vi.fn();
let cuenta: Partial<CuentaComercial>;
let documentos: Partial<DocumentoCuentaComercial>[] = [];
vi.mock("../comercial.hooks", () => ({
  useCreateComunicacion: () => ({ mutateAsync: aceptar, isPending: false, isError: false }),
  useUpdateCuentaComercial: () => ({ mutateAsync: guardarCuenta, isPending: false }),
  useCuentaComercial: () => ({ data: cuenta }),
  useCotizacionVersion: () => ({ data: { cotizacion: 155, version: 1, precio_total: "4829.46", moneda: "BOB", forma_pago: "Contado" } }),
  useCreateDocumentoCuentaComercial: () => ({ mutateAsync: guardarContrato, isPending: false }),
  useDocumentosCuentaComercial: () => ({ data: documentos, isLoading: false }),
  useSolicitudComercial: () => ({ isLoading: false, data: { productosCotizados: [
    { cotizacionVersion: { id: 9 }, cotizacionDetalle: { id: 1, cantidad: "500", unidad_comercial: "unidad" }, producto: { nombre: "BLS PEBD 20X50X30" } },
    { cotizacionVersion: { id: 8 }, cotizacionDetalle: { id: 2, cantidad: "10", unidad_comercial: "kg" }, producto: { nombre: "DE OTRA VERSIÓN" } },
  ] } }),
  useSolicitudesComerciales: () => ({ data: [{ id: 7, cuenta_comercial: 1 }], isLoading: false }),
}));

import RegistrarComunicacionModal from "./RegistrarComunicacionModal";

const abrir = (datos: Partial<CuentaComercial>) => {
  cuenta = { id: 1, puede_editar: true, documento_identidad: null, numero_documento: "", ...datos };
  render(<RegistrarComunicacionModal open onClose={vi.fn()} solicitudInicial={7} cotizacionVersionInicial={9} accionInicial="aceptar" />);
};
const escribir = (nombre: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nombre), { target: { value } });
const enviar = () => {
  escribir(/Código ERP/, "ERP-1");
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: /generar pedido/ }));
};

beforeEach(() => { documentos = []; guardarContrato.mockReset().mockResolvedValue({ id: 50 }); aceptar.mockReset().mockResolvedValue({}); guardarCuenta.mockReset().mockResolvedValue({}); });
afterEach(cleanup);

it("si falta el documento, lo guarda en la cuenta antes de aceptar", async () => {
  abrir({});
  escribir("Tipo de documento", "ci");
  escribir("N.º documento cliente", "1234567");
  escribir("Complemento", "1b");
  enviar();
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(guardarCuenta).toHaveBeenCalledExactlyOnceWith({ id: 1, data: { documento_identidad: "ci", numero_documento: "1234567", complemento_documento: "1B" } });
  expect(guardarCuenta.mock.invocationCallOrder[0]).toBeLessThan(aceptar.mock.invocationCallOrder[0]);
});

it("propone el tipo registrado y permite completar solo el número", async () => {
  abrir({ documento_identidad: "nit" });
  escribir("N.º documento cliente", "1020304050");
  enviar();
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(guardarCuenta.mock.calls[0][0].data).toMatchObject({ documento_identidad: "nit", numero_documento: "1020304050" });
});

it("un documento registrado se muestra bloqueado y no se vuelve a guardar", async () => {
  abrir({ documento_identidad: "ci", numero_documento: "1234567", complemento_documento: "1B" });
  const numero = screen.getByLabelText<HTMLInputElement>("N.º documento cliente");
  expect(numero.value).toBe("1234567-1B");
  expect(numero.readOnly).toBe(true);
  expect(screen.getByLabelText<HTMLInputElement>("Tipo de documento").readOnly).toBe(true);
  enviar();
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(guardarCuenta).not.toHaveBeenCalled();
});

it("el documento es opcional para aceptar", async () => {
  abrir({});
  enviar();
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(guardarCuenta).not.toHaveBeenCalled();
});

it("pide el tipo si se escribió un número", async () => {
  abrir({});
  escribir("N.º documento cliente", "1234567");
  enviar();
  expect(await screen.findByText("Selecciona el tipo de documento del cliente.")).toBeTruthy();
  expect(guardarCuenta).not.toHaveBeenCalled();
  expect(aceptar).not.toHaveBeenCalled();
});

it("si el documento es de otro cliente, lo dice y no genera el pedido", async () => {
  guardarCuenta.mockRejectedValue(new Error("Ya existe un cliente con este documento: El Ceibo."));
  abrir({ documento_identidad: "nit" });
  escribir("N.º documento cliente", "1020304050");
  enviar();
  expect(await screen.findByText(/Ya existe un cliente con este documento/)).toBeTruthy();
  expect(aceptar).not.toHaveBeenCalled();
});

it("quien no gestiona al cliente no puede agregar el documento", () => {
  abrir({ puede_editar: false });
  expect(screen.getByLabelText<HTMLInputElement>("N.º documento cliente").readOnly).toBe(true);
});

it("el porcentaje calcula el monto del anticipo, que es lo que se guarda", async () => {
  abrir({});
  escribir("Anticipo (%)", "50");
  expect(screen.getByLabelText<HTMLInputElement>(/Anticipo recibido/).value).toBe("2414.73");
  enviar();
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(aceptar.mock.calls[0][0].anticipo_recibido).toBe("2414.73");
});

it("al escribir el monto se calcula el porcentaje, y el 100 % es el total exacto", () => {
  abrir({});
  const porcentaje = screen.getByLabelText<HTMLInputElement>("Anticipo (%)");
  escribir(/Anticipo recibido/, "1000");
  expect(porcentaje.value).toBe("20.71");
  escribir("Anticipo (%)", "100");
  expect(screen.getByLabelText<HTMLInputElement>(/Anticipo recibido/).value).toBe("4829.46");
});

it.each([["Anticipo (%)", "100.01"], [/Anticipo recibido/, "4829.47"]])("avisa al instante si el anticipo supera el total: %s", (campo, valor) => {
  abrir({});
  escribir(campo, valor);
  expect(screen.getByRole("alert").textContent).toMatch(/No puede ser mayor que el total de la oferta/);
  enviar();
  expect(screen.getByText("El anticipo no puede superar el importe total de la oferta.")).toBeTruthy();
  expect(guardarCuenta).not.toHaveBeenCalled();
  expect(aceptar).not.toHaveBeenCalled();
});

it("no permite números negativos en el anticipo", () => {
  abrir({});
  for (const campo of ["Anticipo (%)", /Anticipo recibido/]) {
    const entrada = screen.getByLabelText<HTMLInputElement>(campo);
    expect(fireEvent.keyDown(entrada, { key: "-" })).toBe(false);
    escribir(campo, "-5");
    expect(entrada.value).toBe("0");
  }
});

const contrato = (id: number, vigencia_hasta: string | null): Partial<DocumentoCuentaComercial> => ({ id, tipo: "contrato", activo: true, referencia: `C-${id}`, nombre_archivo: "c.pdf", vigencia_hasta });
const elegirContrato = () => escribir("Evidencia de aceptación", "contrato");

it("los campos de contrato solo aparecen con esa evidencia", () => {
  abrir({});
  expect(screen.queryByLabelText("Contrato del cliente")).toBeNull();
  elegirContrato();
  expect(screen.getByLabelText("Contrato del cliente")).toBeTruthy();
  expect(screen.queryByLabelText("Referencia de comprobante")).toBeNull();
});

it("propone el único contrato vigente y lo vincula sin volver a subirlo", async () => {
  documentos = [contrato(3, "2999-06-30"), contrato(4, "2020-01-31")];
  abrir({});
  elegirContrato();
  expect(screen.getByLabelText<HTMLSelectElement>("Contrato del cliente").value).toBe("3");
  expect(screen.getByLabelText<HTMLInputElement>("Contrato vigente hasta").value).toBe("30/06/2999");
  expect(screen.getByRole<HTMLOptionElement>("option", { name: /C-4 · Vencido el 31\/01\/2020/ }).disabled).toBe(true);
  enviar();
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(aceptar.mock.calls[0][0]).toMatchObject({ tipo_evidencia: "contrato", documento_cuenta: 3 });
  expect(guardarContrato).not.toHaveBeenCalled();
});

it("con varios vigentes, la ejecutiva debe elegir", async () => {
  documentos = [contrato(3, "2999-06-30"), contrato(5, null)];
  abrir({});
  elegirContrato();
  enviar();
  expect(aceptar).not.toHaveBeenCalled();
  escribir("Contrato del cliente", "5");
  fireEvent.click(screen.getByRole("button", { name: /generar pedido/ }));
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(aceptar.mock.calls[0][0].documento_cuenta).toBe(5);
});

it("si solo hay vencidos, avisa y pide registrar el renovado", () => {
  documentos = [contrato(4, "2020-01-31")];
  abrir({});
  elegirContrato();
  expect(screen.getByRole("status").textContent).toMatch(/venció el 31\/01\/2020/);
  expect(screen.getByLabelText<HTMLSelectElement>("Contrato del cliente").value).toBe("nuevo");
  enviar();
  expect(guardarContrato).not.toHaveBeenCalled();
  expect(aceptar).not.toHaveBeenCalled();
});

it("un contrato nuevo se guarda en Documentos una sola vez, aunque se reintente", async () => {
  aceptar.mockRejectedValueOnce(new Error("La oferta no tiene peso."));
  abrir({});
  elegirContrato();
  const archivo = new File(["%PDF-"], "contrato.pdf", { type: "application/pdf" });
  escribir("N.º o referencia del contrato", "C-2027");
  escribir("Contrato vigente hasta", "2999-12-31");
  fireEvent.change(screen.getByLabelText(/Archivo del contrato/), { target: { files: [archivo] } });
  // jsdom no reconoce como completo un archivo puesto así.
  screen.getByLabelText<HTMLInputElement>(/Archivo del contrato/).required = false;
  enviar();
  expect(await screen.findByText("La oferta no tiene peso.")).toBeTruthy();
  expect(guardarContrato).toHaveBeenCalledExactlyOnceWith({ cuenta_comercial: 1, tipo: "contrato", referencia: "C-2027", vigencia_hasta: "2999-12-31", activo: true, archivo });
  documentos = [contrato(50, "2999-12-31")];
  fireEvent.click(screen.getByRole("button", { name: /generar pedido/ }));
  await waitFor(() => expect(aceptar).toHaveBeenCalledTimes(2));
  expect(aceptar.mock.calls[1][0].documento_cuenta).toBe(50);
  expect(guardarContrato).toHaveBeenCalledOnce();
});

it.each([["Pagará contra entrega", "Pagará contra entrega"], ["", "Aceptación del cliente registrada. Evidencia: deposito."]])("las observaciones son un solo campo opcional: «%s»", async (texto, contenido) => {
  abrir({});
  escribir("Observaciones (opcional)", texto);
  enviar();
  await waitFor(() => expect(aceptar).toHaveBeenCalledOnce());
  expect(aceptar.mock.calls[0][0].contenido).toBe(contenido);
});

it("muestra arriba el cliente y solo los productos de la versión que se acepta", () => {
  abrir({ tipo_persona: "juridica", nombre_comercial: "El Cóndor" });
  expect(screen.getByText("El Cóndor")).toBeTruthy();
  const productos = screen.getByRole("region", { name: "Resumen de la oferta" });
  expect(productos.textContent).toContain("BLS PEBD 20X50X30");
  expect(productos.textContent).toContain("500 unidades");
  expect(productos.textContent).not.toContain("DE OTRA VERSIÓN");
  expect(screen.queryByText(/La API actual/)).toBeNull();
});
