import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/app/errors/app-error";

import type { Reclamo } from "../reclamos.types";

const registrar = vi.fn();
const corregir = vi.fn();
const persona = (id: number, nombres: string, activo = true) => ({ id, nombres, apellido_paterno: "", activo });
const cliente = (id: number, nombre: string, ejecutivo: string | null) => ({
  id, tipo_persona: "juridica", nombre_comercial: nombre, razon_social: "", alias: "", estado: "cliente", contactos: [], created_at: "2026-01-01",
  ejecutivo_asignado: ejecutivo ? 2 : null, ejecutivo_nombre: ejecutivo,
});
const linea = (id: number, nombre: string, es_historico = false) => ({ id, es_historico, producto_version: { nombre } });
let lineas = [linea(71, "Bolsa negra"), linea(72, "Bobina"), linea(70, "Versión anterior", true)];
let abiertos: unknown[] = [];
const opcion = (id: number, nombre: string, activa = true, afecta_producto = true, pide_pedido = true) => ({ id, nombre, activa, afecta_producto, pide_pedido });
const CATEGORIAS = [
  { id: 1, dirigido_a: "producto", nombre: "Confección", investiga: "produccion", activa: true, opciones: [opcion(11, "Sello abierto"), opcion(12, "Mal troquelado"), opcion(13, "En desuso", false)] },
  { id: 2, dirigido_a: "producto", nombre: "Desactivada", investiga: "produccion", activa: false, opciones: [opcion(21, "Otro")] },
  { id: 4, dirigido_a: "producto", nombre: "Entrega", investiga: "produccion", activa: true, opciones: [opcion(41, "Llegó tarde", true, false), opcion(42, "Llegó otro producto", true, false, false)] },
  { id: 3, dirigido_a: "persona", nombre: "Atención", investiga: "ventas", activa: true, opciones: [opcion(31, "Mal trato")] },
];

vi.mock("@/features/comercial/comercial.hooks", () => ({
  useCuentasComerciales: () => ({ data: [cliente(1, "El Ceibo", "Juana Pérez"), cliente(2, "Panadería", null)], isLoading: false }),
  useCuentaComercial: (id: number) => ({ data: id === 1 ? { contactos: [persona(5, "Ana"), persona(6, "De baja", false)] } : undefined }),
  usePedidoConDetalles: (id: number) => ({ data: id ? { detalles: lineas } : undefined, isLoading: false }),
}));
vi.mock("@/features/productos/productos.hooks", () => ({ useBuscarProductosCatalogo: () => ({ data: undefined }) }));
vi.mock("../reclamos.hooks", () => ({
  useRegistrarReclamo: () => ({ mutateAsync: registrar, isPending: false }),
  useCorregirReclamo: () => ({ mutateAsync: corregir, isPending: false }),
  usePedidosDeCliente: (id: number | null) => ({ data: { results: id === 1 ? [{ id: 45, numero: "PED-45", fecha_pedido: "2026-12-01" }] : [] }, isLoading: false }),
  useCategoriasReclamo: () => ({ data: CATEGORIAS, isLoading: false, isError: false }),
  usePersonas: () => ({ data: [{ id: 7, nombre: "Rosa Vaca", roles: ["Encargada de Ventas"] }], isLoading: false }),
  useReclamos: (_: unknown, activa: boolean) => ({ data: activa ? { results: abiertos } : undefined }),
}));

import ReclamoModal from "./ReclamoModal";

const onGuardado = vi.fn();
const abrir = (reclamo?: Reclamo) => render(<MemoryRouter><ReclamoModal reclamo={reclamo} onClose={vi.fn()} onGuardado={onGuardado} /></MemoryRouter>);
const elegirCliente = (nombre: string) => {
  fireEvent.focus(screen.getByLabelText("Cliente"));
  fireEvent.click(screen.getByRole("option", { name: new RegExp(nombre) }));
};
const cambiar = (campo: string, value: string) => fireEvent.change(screen.getByLabelText(campo), { target: { value } });
const elegirMotivo = (contra: string, categoria: string, motivo: string) => {
  fireEvent.click(screen.getByRole("radio", { name: contra }));
  cambiar("Categoría", categoria);
  cambiar("Motivo", motivo);
};
const opciones = (campo: string) => [...(screen.getByLabelText(campo) as HTMLSelectElement).options].slice(1).map((item) => item.text);
const guardar = (nombre = "Registrar reclamo") => screen.getByRole("button", { name: nombre });
const llenar = () => {
  elegirCliente("El Ceibo");
  elegirMotivo("Un producto", "1", "11");
  cambiar("¿Qué pasó?", "  Se abre  ");
  cambiar("¿Por dónde se comunicó?", "whatsapp");
};

describe("ReclamoModal", () => {
  beforeEach(() => {
    registrar.mockReset().mockResolvedValue({ id: 9 });
    corregir.mockReset().mockResolvedValue({ id: 9 });
    onGuardado.mockReset();
    lineas = [linea(71, "Bolsa negra"), linea(72, "Bobina"), linea(70, "Versión anterior", true)];
    abiertos = [];
  });
  afterEach(cleanup);

  it("registra con los cinco datos obligatorios y dice quién queda a cargo", async () => {
    abrir();
    expect(guardar()).toHaveProperty("disabled", true);
    llenar();
    expect(screen.getByText("Juana Pérez")).toBeTruthy();
    fireEvent.click(guardar());
    await waitFor(() => expect(onGuardado).toHaveBeenCalledWith({ id: 9 }));
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({
      cuenta_comercial: 1, opcion: 11, descripcion: "Se abre", canal: "whatsapp", prioridad: "normal",
      pedido: null, pedido_detalle: null, producto: null, contacto: null, cantidad_afectada: null, evidencias: [], involucrado: null,
    }));
  });

  it("avisa si el cliente no tiene ejecutiva", () => {
    abrir();
    elegirCliente("Panadería");
    expect(screen.getByText(/cualquier ejecutiva comercial/)).toBeTruthy();
  });

  it("propone el producto si el pedido tiene uno solo, y ofrece solo los vigentes", async () => {
    lineas = [linea(71, "Bolsa negra"), linea(70, "Versión anterior", true)];
    abrir();
    llenar();
    cambiar("Pedido (opcional)", "45");
    expect(screen.queryByText("Versión anterior")).toBeNull();
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ pedido: 45, pedido_detalle: 71 })));
  });

  it("al cambiar de cliente olvida el pedido del anterior", async () => {
    abrir();
    llenar();
    cambiar("Pedido (opcional)", "45");
    fireEvent.change(screen.getByLabelText("Cliente"), { target: { value: "Pana" } });
    fireEvent.click(screen.getByRole("option", { name: /Panadería/ }));
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ cuenta_comercial: 2, pedido: null, pedido_detalle: null })));
  });

  it("avisa si el pedido ya tiene un reclamo abierto", () => {
    abiertos = [{ id: 3, numero: "REC-00003", pedido: 45 }];
    abrir();
    llenar();
    cambiar("Pedido (opcional)", "45");
    expect(screen.getByRole("status").textContent).toContain("REC-00003");
    expect(guardar()).toHaveProperty("disabled", false);
  });

  it("rechaza al elegirlo un archivo que no se admite y envía los demás", async () => {
    abrir();
    llenar();
    const pdf = new File(["x"], "nota.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Fotos o PDF (opcional)"), { target: { files: [pdf, new File(["x"], "video.mp4")] } });
    expect(screen.getByRole("alert").textContent).toContain("video.mp4");
    fireEvent.change(screen.getByLabelText("Fotos o PDF (opcional)"), { target: { files: [new File(["x"], "otra.pdf")] } });
    fireEvent.click(screen.getByLabelText("Quitar otra.pdf"));
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar.mock.calls[0][0].evidencias).toEqual([pdf]));
  });

  it("muestra cada error junto a su campo y no pierde lo escrito", async () => {
    registrar.mockRejectedValue(new AppError("UNKNOWN_ERROR", "x", { details: { unidad_afectada: ["Indica la unidad."] } }));
    abrir();
    llenar();
    cambiar("Pedido (opcional)", "45");
    fireEvent.click(guardar());
    // El campo estaba oculto: se abre para poder corregirlo.
    expect(await screen.findByText("Indica la unidad.")).toBeTruthy();
    expect(screen.getByText("Revisa los campos marcados.")).toBeTruthy();
    expect(screen.getByLabelText("¿Qué pasó?")).toHaveProperty("value", "  Se abre  ");
    expect(onGuardado).not.toHaveBeenCalled();
  });

  it("por un producto ofrece solo motivos de producto, y no pregunta por personas", () => {
    abrir();
    elegirCliente("El Ceibo");
    expect(screen.queryByLabelText("Categoría")).toBeNull();
    elegirMotivo("Un producto", "1", "11");
    expect(opciones("Categoría")).toEqual(["Confección", "Entrega"]);
    expect(opciones("Motivo")).toEqual(["Sello abierto", "Mal troquelado"]);
    expect(screen.getByLabelText("Producto del catálogo (opcional)")).toBeTruthy();
    expect(screen.queryByLabelText("¿Contra quién?")).toBeNull();
  });

  it("contra una persona ofrece solo motivos de persona, y olvida lo del producto", async () => {
    abrir();
    llenar();
    cambiar("Pedido (opcional)", "45");
    cambiar("Producto del pedido (opcional)", "72");
    fireEvent.click(screen.getByRole("button", { name: /Agregar contacto/ }));
    cambiar("Cantidad afectada", "5");
    fireEvent.click(screen.getByRole("radio", { name: "Una persona" }));
    expect(guardar()).toHaveProperty("disabled", true);
    expect(opciones("Categoría")).toEqual(["Atención"]);
    elegirMotivo("Una persona", "3", "31");
    ["Pedido (opcional)", "Producto del pedido (opcional)", "Producto del catálogo (opcional)", "Cantidad afectada", "Unidad"].forEach((campo) => expect(screen.queryByLabelText(campo)).toBeNull());
    expect(screen.getByText(/se entiende que es Juana Pérez/)).toBeTruthy();
    cambiar("¿Contra quién?", "7");
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({
      opcion: 31, involucrado: 7, pedido: null, pedido_detalle: null, producto: null, cantidad_afectada: null, unidad_afectada: "",
    })));
  });

  it("la cantidad se pide cuando ya se sabe de qué pedido o producto es", () => {
    abrir();
    llenar();
    fireEvent.click(screen.getByRole("button", { name: "Agregar contacto o prioridad" }));
    expect(screen.queryByLabelText("Cantidad afectada")).toBeNull();
    cambiar("Pedido (opcional)", "45");
    expect(screen.getByLabelText("Cantidad afectada")).toBeTruthy();
  });

  it("si llegó tarde no pide producto ni cantidad, y olvida lo que se había puesto", async () => {
    abrir();
    llenar();
    cambiar("Pedido (opcional)", "45");
    cambiar("Producto del pedido (opcional)", "72");
    fireEvent.click(screen.getByRole("button", { name: /Agregar contacto/ }));
    cambiar("Cantidad afectada", "5");
    cambiar("Unidad", "kg");
    cambiar("Categoría", "4");
    cambiar("Motivo", "41");
    ["Cantidad afectada", "Unidad", "Producto del pedido (opcional)", "Producto del catálogo (opcional)"].forEach((campo) => expect(screen.queryByLabelText(campo)).toBeNull());
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({
      opcion: 41, pedido: 45, pedido_detalle: null, producto: null, cantidad_afectada: null, unidad_afectada: "",
    })));
  });

  it("si llegó otro producto no pide pedido, producto ni cantidad", async () => {
    abrir();
    llenar();
    cambiar("Pedido (opcional)", "45");
    cambiar("Producto del pedido (opcional)", "72");
    cambiar("Categoría", "4");
    cambiar("Motivo", "42");
    fireEvent.click(screen.getByRole("button", { name: "Agregar contacto o prioridad" }));
    ["Pedido (opcional)", "Producto del pedido (opcional)", "Producto del catálogo (opcional)", "Cantidad afectada", "Unidad"].forEach((campo) => expect(screen.queryByLabelText(campo)).toBeNull());
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ opcion: 42, pedido: null, pedido_detalle: null, producto: null, cantidad_afectada: null })));
  });

  it("desde un pedido lo conserva aunque el motivo no lo pregunte", async () => {
    render(<MemoryRouter><ReclamoModal clienteInicial={1} pedidoInicial={{ id: 12, numero: "PED-12" }} onClose={vi.fn()} onGuardado={onGuardado} /></MemoryRouter>);
    elegirMotivo("Un producto", "4", "42");
    cambiar("¿Qué pasó?", "x");
    cambiar("¿Por dónde se comunicó?", "whatsapp");
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ pedido: 12, pedido_detalle: null })));
  });

  it("uno anterior a las categorías se corrige sin obligar a clasificarlo", async () => {
    abrir({ id: 9, numero: "REC-00009", cuenta_comercial: 1, opcion: null, dirigido_a: null, motivo_label: "Medidas", descripcion: "x", fecha_reclamo: "2026-12-20", canal: "email", pedido: null, prioridad: "normal", unidad_afectada: "", acciones_permitidas: ["corregir", "corregir_motivo"] } as unknown as Reclamo);
    expect(screen.getByText(/Se registró como «Medidas»/)).toBeTruthy();
    fireEvent.click(guardar("Guardar cambios"));
    await waitFor(() => expect(corregir).toHaveBeenCalledWith({ id: 9, datos: expect.objectContaining({ opcion: null }) }));
  });

  it("la ejecutiva involucrada no puede cambiar el motivo", () => {
    abrir({ id: 9, numero: "REC-00009", cuenta_comercial: 1, opcion: 31, dirigido_a: "persona", descripcion: "x", canal: "email", pedido: null, prioridad: "normal", unidad_afectada: "", acciones_permitidas: ["corregir"] } as unknown as Reclamo);
    expect(screen.getByLabelText("Motivo")).toHaveProperty("disabled", true);
    expect(screen.getByText(/solo lo cambia Gerencia/)).toBeTruthy();
  });

  it("desde un pedido llega con el cliente y el pedido elegidos, aunque no esté en la lista", async () => {
    render(<MemoryRouter><ReclamoModal clienteInicial={1} pedidoInicial={{ id: 12, numero: "PED-12" }} onClose={vi.fn()} onGuardado={onGuardado} /></MemoryRouter>);
    expect(screen.getByRole("option", { name: "PED-12" })).toBeTruthy();
    elegirMotivo("Un producto", "1", "12");
    cambiar("¿Qué pasó?", "x");
    cambiar("¿Por dónde se comunicó?", "whatsapp");
    fireEvent.click(guardar());
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ cuenta_comercial: 1, pedido: 12 })));
  });

  it("corrige sin permitir cambiar el cliente, y conserva un contacto dado de baja", async () => {
    abrir({
      id: 9, numero: "REC-00009", cuenta_comercial: 1, cliente_nombre: "El Ceibo", opcion: 13, dirigido_a: "producto", descripcion: "Se abre", fecha_reclamo: "2026-12-20",
      canal: "email", pedido: null, pedido_detalle: null, producto: null, contacto: 6, contacto_nombre: "De baja", prioridad: "alta",
      cantidad_afectada: "5.00", unidad_afectada: "kg", acciones_permitidas: ["corregir", "corregir_motivo"],
    } as unknown as Reclamo);
    expect(screen.queryByLabelText("Cliente")).toBeNull();
    expect(screen.queryByLabelText("Fotos o PDF (opcional)")).toBeNull();
    expect(screen.getByLabelText("Persona que reclamó")).toHaveProperty("value", "6");
    // El motivo guardado se conserva aunque ya no se ofrezca.
    expect(opciones("Motivo")).toEqual(["Sello abierto", "Mal troquelado", "En desuso"]);
    cambiar("Motivo", "12");
    fireEvent.click(guardar("Guardar cambios"));
    await waitFor(() => expect(corregir).toHaveBeenCalledWith({ id: 9, datos: expect.objectContaining({ opcion: 12, contacto: 6, cantidad_afectada: "5.00" }) }));
  });
});
