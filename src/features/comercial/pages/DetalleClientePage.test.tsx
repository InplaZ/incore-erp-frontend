import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let puedeEditar = true;
let cambios: Record<string, unknown> = {};

const cliente = () => ({
  id: 1, tipo_persona: "juridica", nombre_comercial: "El Ceibo", razon_social: "Embutidos El Ceibo", etapa_crm: "cliente",
  documento_identidad: "nit", numero_documento: "1023", codigo_cliente: null, ejecutivo_asignado: 2, ejecutivo_nombre: "Maria Lopez",
  puede_editar: puedeEditar, estado: "cliente", telefono: "", correo: "", contacto_principal: null, contactos_count: 0,
  ubicacion_principal: null, ubicaciones_count: 1, ...cambios,
});
const actividad = {
  id: 5, cuenta_comercial: 1, tipo: "llamada", descripcion: "Llamar por la oferta", estado: "pendiente",
  fecha_programada: "2020-01-01T10:00:00Z", fecha_completada: null, resultado: "", solicitud_comercial: 21, cotizacion_version: 33,
};

vi.mock("../comercial.hooks", () => ({
  useCuentaComercial: () => ({ data: cliente(), isLoading: false, isError: false }),
  useActividadesComerciales: () => ({ data: [actividad], isLoading: false }),
  useSolicitudesComerciales: () => ({
    data: [
      { id: 21, fecha: "2026-12-20T10:00:00Z", descripcion: "Bolsa negra", estado: "esperando_respuesta", fecha_entrega: "2027-01-08" },
      { id: 9, fecha: "2026-12-01T10:00:00Z", descripcion: "Bobina", estado: "convertida", fecha_entrega: null },
    ],
    isLoading: false,
  }),
  usePedidos: () => ({
    data: { count: 30, results: [{ id: 4, numero: "PED-4", fecha_pedido: "2026-12-14T10:00:00Z", estado: "en_produccion", subtotal: "3642.8", moneda: "BOB" }] },
    isLoading: false,
  }),
  useUpdateActividadComercial: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useLineaTiempoCliente: () => ({
    data: [
      { id: "a", categoria: "oferta", titulo: "El cliente rechazó la oferta", detalle: "Motivo: Precio", fecha: "2026-12-24T14:00:00Z", usuario: "Maria Lopez", actividad: null, solicitud: 21, pedido: null },
      { id: "b", categoria: "actividad", titulo: "Actividad cancelada", detalle: "", fecha: "2026-12-23T14:00:00Z", usuario: "Sistema", actividad: 5, solicitud: null, pedido: null },
    ],
  }),
  useContactosComerciales: () => ({ data: [], isLoading: false, isError: false }),
  useCreateContactoComercial: () => ({ isPending: false }),
  useUpdateContactoComercial: () => ({ isPending: false }),
  useDesactivarContactoComercial: () => ({ isPending: false }),
}));
vi.mock("@/features/comercial/components/FichaGeneralEditable", () => ({ default: () => <p>Formulario de la ficha</p> }));
vi.mock("@/features/comercial/components/UbicacionesComercialesSection", () => ({ default: () => null }));
vi.mock("@/features/comercial/components/DocumentacionCuentaSection", () => ({ default: () => null }));
vi.mock("@/features/comercial/components/ComunicacionModal", () => ({ default: () => null }));
vi.mock("@/features/comercial/components/actividades/NuevaActividadModal", () => ({
  default: ({ open, actividad: editada }: { open: boolean; actividad?: { id: number } }) =>
    open ? <p>{editada ? `Editando actividad ${editada.id}` : "Actividad nueva"}</p> : null,
}));
vi.mock("@/features/comercial/components/RegistrarComunicacionModal", () => ({
  default: ({ open, solicitudInicial, cotizacionVersionInicial }: { open: boolean; solicitudInicial?: number; cotizacionVersionInicial?: number }) =>
    open ? <p>Comunicación de la oferta {solicitudInicial}, versión {cotizacionVersionInicial}</p> : null,
}));
vi.mock("@/features/comercial/components/actividades/ActividadMenu", () => ({
  default: ({ onEdit, onRegistrarComunicacion }: { onEdit: () => void; onRegistrarComunicacion: () => void }) => (
    <><button onClick={onEdit}>Editar</button><button onClick={onRegistrarComunicacion}>Registrar comunicación</button></>
  ),
}));

import DetalleClientePage from "./DetalleClientePage";

function Destino() {
  const { pathname, search } = useLocation();
  return <p>Destino {pathname}{search}</p>;
}
const abrir = () => render(
  <MemoryRouter initialEntries={["/clientes/1"]}>
    <Routes>
      <Route path="/clientes/:id" element={<DetalleClientePage />} />
      <Route path="*" element={<Destino />} />
    </Routes>
  </MemoryRouter>,
);
const boton = (nombre: string | RegExp) => screen.getByRole("button", { name: nombre });

describe("Ficha del cliente", () => {
  beforeEach(() => { puedeEditar = true; cambios = {}; });
  afterEach(cleanup);

  it("sin ningún dato para comunicarse indica qué falta en lugar de quedar vacío", () => {
    abrir();
    expect(screen.getByRole("heading", { name: "Datos de la empresa" })).toBeTruthy();
    expect(screen.getAllByText("Embutidos El Ceibo · NIT 1023").length).toBeGreaterThan(0);
    for (const dato of ["Sin teléfono", "Sin correo", "Sin dirección"]) expect(screen.getByText(dato)).toBeTruthy();
  });

  it("avisa si no tiene ejecutiva y lleva a asignarla", () => {
    cambios = { ejecutivo_asignado: null, ejecutivo_nombre: null };
    abrir();
    expect(screen.getByText(/Sin ejecutiva asignada/)).toBeTruthy();
    fireEvent.click(boton("Asignar ahora"));
    expect(screen.queryByText(/Sin ejecutiva asignada/)).toBeNull();
  });

  it("sin persona de contacto muestra los datos generales de la empresa", () => {
    cambios = { telefono: "+591 22281898", correo: "ventas@ceibo.bo", direccion: "Av. Arce 100" };
    abrir();
    expect(screen.getByRole("heading", { name: "Datos de la empresa" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Agregar persona de contacto" })).toBeTruthy();
    for (const dato of ["+591 22281898", "ventas@ceibo.bo", "Av. Arce 100"]) expect(screen.getByText(dato)).toBeTruthy();
    expect(screen.queryByText(/Sin ejecutiva asignada/)).toBeNull();
  });

  it("el resumen muestra lo que está en curso, lo atrasado y lo que falta", () => {
    abrir();
    expect(screen.getByText("Oferta #21")).toBeTruthy();
    expect(screen.queryByText("Oferta #9")).toBeNull();
    expect(screen.getByText("Esperando respuesta")).toBeTruthy();
    expect(screen.getByText("En producción")).toBeTruthy();
    expect(screen.getByText("Atrasada")).toBeTruthy();
    expect(screen.getByText(/falta: una persona de contacto\./)).toBeTruthy();
    // La fecha sin hora no retrocede un día en Bolivia.
    expect(screen.getByText(/08\/01\/2027/)).toBeTruthy();
    expect(boton(/^Pedidos/).textContent).toContain("30");
  });

  it("«Editar datos» abre el formulario de la ficha", () => {
    abrir();
    const seccion = screen.getByText("Formulario de la ficha").parentElement!;
    expect(seccion.hidden).toBe(true);
    fireEvent.click(boton("Editar datos"));
    expect(seccion.hidden).toBe(false);
  });

  it("«Nueva oferta» lleva al cliente ya elegido y un pedido se puede abrir", () => {
    abrir();
    expect(screen.getByRole("link", { name: /PED-4/ }).getAttribute("href")).toBe("/pedido?pedido=4");
    fireEvent.click(screen.getByRole("link", { name: "Nueva oferta" }));
    expect(screen.getByText("Destino /requerimientos/?cliente=1")).toBeTruthy();
  });

  it("una actividad se edita y su comunicación queda enlazada a la oferta", () => {
    abrir();
    fireEvent.click(boton(/^Actividades/));
    fireEvent.click(boton("Editar"));
    expect(screen.getByText("Editando actividad 5")).toBeTruthy();
    fireEvent.click(boton("Registrar comunicación"));
    expect(screen.getByText("Comunicación de la oferta 21, versión 33")).toBeTruthy();
  });

  it("el historial muestra todo y se puede filtrar", () => {
    abrir();
    fireEvent.click(boton("Historial"));
    expect(screen.getByText("Actividad cancelada")).toBeTruthy();
    fireEvent.click(boton("Ofertas (1)"));
    expect(screen.queryByText("Actividad cancelada")).toBeNull();
    expect(screen.getByText("El cliente rechazó la oferta")).toBeTruthy();
  });

  it("quien no gestiona al cliente solo consulta", () => {
    puedeEditar = false;
    abrir();
    expect(screen.getByText(/Solo consulta/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Nueva oferta" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Editar datos" })).toBeNull();
  });
});
