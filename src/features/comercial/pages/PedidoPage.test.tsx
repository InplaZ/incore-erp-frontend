import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const confirmar = vi.fn();
const revisar = vi.fn();
const listar = vi.fn();
let extraPedido: Record<string, unknown> = {};
let ordenes: unknown[] = [];
let ejecutivo: string | null = null;
let linea: Record<string, unknown> = {};
let historial: unknown[] = [];

const pedido = {
  id: 7, numero: "PED-7", cliente_nombre: "Cliente", cliente_alias: "", cotizacion_numero: "COT-1", version_numero: 1,
  fecha_pedido: "2026-12-24T10:00:00Z", fecha_entrega_comprometida: null, subtotal: "10", anticipo_recibido: "0",
  moneda: "BOB", estado: "borrador", estado_revision_tecnica: null, productos_count: 1,
  puede_gestionar: true, puede_confirmar_comercialmente: true,
};

vi.mock("../comercial.hooks", () => ({
  useConfirmarPedido: () => ({ mutateAsync: confirmar, isPending: false }),
  usePedidos: (params: unknown) => { listar(params); return ({ data: { count: 1, results: [{ ...pedido, ...extraPedido }] }, isLoading: false, isError: false }); },
  useResumenPedidos: () => ({ data: undefined, isLoading: true, isError: false }),
  usePedidoConDetalles: () => ({
    data: {
      pedido: {
        ...pedido, ...extraPedido,
        cuenta_comercial: { id: 1, razon_social: "", nombre: "Cliente", alias: "", ejecutivo_nombre: ejecutivo },
        cotizacion_version: { id: 1, version: 1, cotizacion_numero: "COT-1", moneda: "BOB", precio_total: "10" },
        version_cotizacion_vigente: null,
      },
      detalles: [{ id: 1, cantidad: 1, unidad_comercial: "unidad", peso_kg: 1, precio_unitario: 10, precio_total: 10, observaciones: "", ordenes_revision: ordenes, tipo_aprobacion: "homologado", especificacion_snapshot: null, producto_version: null, especificacion_producto_solicitado_version: null, ...linea }],
      cantidad_detalles: 1, historial_versiones: historial,
    },
    isLoading: false, isError: false,
  }),
}));
vi.mock("@/features/produccion/ordenes-trabajo.hooks", () => {
  const envio = (mutate: unknown) => ({ mutate, reset: vi.fn(), isPending: false, isError: false });
  return {
    useParametrosOT: () => ({ data: { extrusion: { material: "PEBD" }, flexografia: null, confeccion: null }, isLoading: false, isError: false }),
    useRevisarOTComercialmente: () => envio(revisar),
    useReenviarOT: () => envio(vi.fn()),
  };
});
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
  afterEach(() => { cleanup(); extraPedido = {}; historial = []; linea = {}; });

  it("muestra la entrega y el pago que se confirman, y pide marcar la revisión", () => {
    extraPedido = { fecha_entrega_comprometida: "2027-01-12", anticipo_recibido: "4", observaciones: "Entregar por la mañana" };
    historial = [{ id: 1, numero: 1, moneda: "BOB", precio_total: "10", vigente: true, fecha_aceptacion: null, revision_tecnica: null, detalles: [], condiciones_comerciales: { forma_pago: "Contado", plazo_entrega_dias: 15, tipo_dias: "calendario", tipo_lugar_entrega: "casa_matriz" } }];
    linea = { cantidad: 100, unidad_comercial: "kg", peso_unitario_kg: 0.02 };
    abrir();
    const pantalla = within(screen.getByRole("dialog"));
    for (const dato of ["12 ene 2027", "15 días calendario", "INPLAZ · Casa Matriz", "Contado", "Bs 4,00", "Bs 6,00", "Entregar por la mañana", "≈ 5.000 bolsas"]) {
      expect(pantalla.getByText(dato), dato).toBeTruthy();
    }
    const boton = pantalla.getByRole("button", { name: "Confirmar pedido" }) as HTMLButtonElement;
    expect(boton.disabled).toBe(true);
    fireEvent.click(pantalla.getByRole("checkbox"));
    expect(boton.disabled).toBe(false);
  });

  it("muestra la ejecutiva del cliente y no a quien tiene la sesión abierta", () => {
    ejecutivo = "Ana Rojas";
    abrir();
    expect(screen.getByText("Ana Rojas")).toBeTruthy();
    expect(screen.queryByText("Maria Lopez")).toBeNull();
    expect(screen.queryByText(/no tiene ejecutiva asignada/)).toBeNull();
  });

  it("avisa que el cliente no tiene responsable y que quedó asignado al confirmar", async () => {
    confirmar.mockResolvedValue({ exito: true, estado: "confirmado", cliente_asignado: true, notificacion_jefe_produccion_enviada: true, notificacion_almacenes_enviada: false });
    abrir();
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
  // Cualquier parte de la fila abre el pedido.
  fireEvent.click(screen.getByText("Sin anticipo"));
  fireEvent.click(screen.getByRole("button", { name: "Registrar reclamo" }));
  expect(screen.getByText("Reclamo del cliente 1, pedido PED-7")).toBeTruthy();
  cleanup();
});

describe("Detalle del pedido", () => {
  const condiciones = {
    forma_pago: "Contado", plazo_entrega_dias: 15, tipo_dias: "calendario", inicio_plazo: "confirmacion",
    fecha_entrega_comprometida: "2027-01-12", tipo_lugar_entrega: "casa_matriz", departamento_destino: "LP", venta_por: "bolsa",
  };
  const version = { id: 1, numero: 1, moneda: "BOB", precio_total: "10", condiciones_comerciales: condiciones, vigente: true, fecha_aceptacion: null, revision_tecnica: null, detalles: [] };
  beforeEach(() => {
    extraPedido = { estado: "confirmado", fecha_entrega_comprometida: "2027-01-12" };
    historial = [version];
    linea = {
      cantidad: 5000, peso_kg: 124.2, fecha_entrega_comprometida: "2027-01-12",
      especificacion_snapshot: {
        tipo: "catalogo", codigo: "123471", nombre: "BLS PEBD BLANCO 40X50", estado_homologacion: "homologado",
        version: { numero_version: 1, material: "PEBD", capas: "monocapa", impresion: false, medio: "" },
        especificacion_bolsa: { ancho_doblado: "40.00", ancho_desdoblado: "40.00", largo_doblado: "50.00", largo_desdoblado: "50.00", fuelle: false, tipo_sello: "fondo" },
      },
    };
  });
  afterEach(() => { cleanup(); extraPedido = {}; historial = []; linea = {}; });
  const detalle = () => {
    render(<MemoryRouter initialEntries={["/pedido?pedido=7"]}><PedidoPage /></MemoryRouter>);
    return within(screen.getByRole("dialog"));
  };

  it("no repite datos", () => {
    const pantalla = detalle();
    for (const unico of ["Cliente", "12 ene 2027", "PEBD", "40 × 50 cm", "15 días calendario", "La confirmación", "INPLAZ · Casa Matriz", "Contado", "Monocapa"]) {
      expect(pantalla.getAllByText(unico), unico).toHaveLength(1);
    }
    expect(pantalla.getByText("5.000 unidades")).toBeTruthy();
    expect(pantalla.queryByText(/Versiones aceptadas|Más datos técnicos/)).toBeNull();
  });

  it("muestra las versiones anteriores solo si hubo más de una", () => {
    historial = [{ ...version, id: 2, numero: 2 }, { ...version, vigente: false, precio_total: "8" }];
    expect(detalle().getByText("Versiones aceptadas (2)")).toBeTruthy();
  });
});

describe("Aprobar las órdenes de trabajo", () => {
  const cuenta = { total: 1, aceptadas: 0, por_aprobar: 1, rechazadas: 0, productos_sin_orden: 0, por_homologar: 0 };
  beforeEach(() => {
    revisar.mockReset();
    extraPedido = { estado: "confirmado", puede_aprobar_ordenes: true, ordenes: cuenta };
    ordenes = [{
      id: 20, numero: "OT-20", cantidad: 60, estado: "pendiente", observaciones: "", editable: true, nota_produccion: "Usar bobina madre", motivo_reenvio: "",
      modificados: [{ area: "Extrusión", campo: "Material", anterior: "PEBD", nuevo: "PEAD", motivo: "" }], completados: [], correcciones: [],
    }];
  });
  afterEach(() => { cleanup(); extraPedido = {}; ordenes = []; });
  const desdeAviso = () => render(<MemoryRouter initialEntries={["/pedido?pedido=7"]}><PedidoPage /></MemoryRouter>);

  it("el aviso abre el pedido con lo que cambió Producción y la ejecutiva la aprueba", () => {
    desdeAviso();
    expect(screen.getByRole("heading", { name: "Revisar órdenes de trabajo · PED-7" })).toBeTruthy();
    expect(screen.getByText("Producción cambió 1 dato de lo que confirmaste")).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getAllByRole("cell").map(celda => celda.textContent)).toEqual(["Extrusión · Material", "PEBD", "PEAD"]);
    expect(screen.queryByRole("button", { name: /Editar parámetros|Homologar/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar aprobación" }));
    expect(revisar.mock.calls[0][0]).toEqual({ ordenId: 20, decision: "aceptar", observaciones: "" });
  });

  it("muestra solo el producto; la entrega, el pago y los precios están en el pedido completo", () => {
    desdeAviso();
    const pantalla = within(screen.getByRole("dialog"));
    expect(pantalla.getByRole("button", { name: "Ver PDF de la OT" })).toBeTruthy();
    expect(pantalla.queryByText(/Total del pedido|Forma de pago|Precio por kg|Subtotal/)).toBeNull();
    fireEvent.click(pantalla.getByRole("button", { name: "Ver pedido completo" }));
    expect(screen.getByText("Total del pedido")).toBeTruthy();
    expect(screen.getByText("Falta: 1 OT por aprobar.")).toBeTruthy();
  });

  it("«Revisar OT» abre la revisión y el resto de la fila el pedido completo", () => {
    render(<MemoryRouter><PedidoPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Revisar OT" }));
    expect(screen.getByRole("heading", { name: /^Revisar órdenes/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    fireEvent.click(screen.getByRole("button", { name: "PED-7" }));
    expect(screen.getByRole("heading", { name: "Pedido PED-7" })).toBeTruthy();
  });

  it("si Producción no cambió nada, lo dice", () => {
    ordenes = [{ ...(ordenes[0] as object), modificados: [] }];
    desdeAviso();
    expect(screen.getByText("Producción no cambió las características que confirmaste.")).toBeTruthy();
  });

  it("rechazar exige el motivo", () => {
    desdeAviso();
    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    const enviar = screen.getByRole("button", { name: "Confirmar rechazo" }) as HTMLButtonElement;
    expect(enviar.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Motivo del rechazo/), { target: { value: "Medida equivocada" } });
    fireEvent.click(enviar);
    expect(revisar.mock.calls[0][0]).toEqual({ ordenId: 20, decision: "rechazar", observaciones: "Medida equivocada" });
  });

  it("no la aprueba quien no lleva al cliente", () => {
    extraPedido = { ...extraPedido, puede_aprobar_ordenes: false, puede_gestionar: false };
    desdeAviso();
    expect(screen.getByText("OT-20")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Revisar OT" })).toBeNull();
  });

  it("con la OT aprobada y el producto sin homologar todavía no es oficial", () => {
    ordenes = [{ ...(ordenes[0] as object), estado: "aceptada" }];
    extraPedido = { ...extraPedido, estado: "pendiente_homologacion", ordenes: { ...cuenta, por_aprobar: 0, aceptadas: 1, por_homologar: 1 } };
    desdeAviso();
    expect(screen.getByText("Falta: 1 producto por homologar en Almacenes.")).toBeTruthy();
    expect(screen.getAllByText("Pendiente de homologación").length).toBeGreaterThan(1);
    expect(screen.queryByRole("link", { name: "Ver seguimiento de producción" })).toBeNull();
  });

  it("un pedido oficial enlaza a su seguimiento", () => {
    ordenes = [{ ...(ordenes[0] as object), estado: "aceptada" }];
    extraPedido = { ...extraPedido, estado: "habilitado_produccion", ordenes: { ...cuenta, por_aprobar: 0, aceptadas: 1 } };
    desdeAviso();
    expect(screen.getByRole("link", { name: "Ver seguimiento de producción" }).getAttribute("href")).toBe("/produccion/pedidos-ids/7");
  });
});

describe("Buscar pedidos", () => {
  const ultima = () => listar.mock.lastCall?.[0];
  afterEach(cleanup);

  it("busca al escribir, sin botón, y vuelve a la primera página", async () => {
    render(<MemoryRouter><PedidoPage /></MemoryRouter>);
    expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " ceibo " } });
    expect(ultima()).toEqual({ estado: "activos", page: 1, page_size: 10 }); // espera la pausa
    await waitFor(() => expect(ultima()).toEqual({ search: "ceibo", estado: "activos", page: 1, page_size: 10 }));
    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "" } });
    await waitFor(() => expect(ultima()).toEqual({ search: "ceibo", page: 1, page_size: 10 }));
    fireEvent.click(screen.getByRole("button", { name: "Limpiar" }));
    await waitFor(() => expect(ultima()).toEqual({ estado: "activos", page: 1, page_size: 10 }));
  });

  it("con las fechas invertidas avisa y no busca", async () => {
    render(<MemoryRouter><PedidoPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/^Desde/), { target: { value: "2026-12-20" } });
    fireEvent.change(screen.getByLabelText(/^Hasta/), { target: { value: "2026-12-10" } });
    expect(screen.getByRole("alert").textContent).toMatch(/fecha inicial/);
    await new Promise((listo) => setTimeout(listo, 350));
    expect(ultima()).toEqual({ estado: "activos", page: 1, page_size: 10 });
  });
});
