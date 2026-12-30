import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/api/api.config", () => ({ api }));

import OrdenTrabajoFormulario from "./OrdenTrabajoFormulario";

const line = {
  cantidad_sin_orden: 100, unidad_comercial: "kg",
  id: 7, cantidad: 100, ordenes_revision: [], orden_produccion_lote: null, producto_version: null,
  especificacion_snapshot: {
    nombre: "Bobina impresa",
    version: { material: "PEBD", micraje: "50.00", impresion: true, cara_impresion: "una_cara", color_impresion: ["Rojo"] },
    especificacion_bobina: { ancho: "40.00", ancho_doblado: null, fuelle_izquierdo: "2.00", fuelle_derecho: "2.00", configuracion_pelicula: "tubular", diametro_nucleo: null, tipo_nucleo: "PVC", peso: "20.00", longitud: "400.00", diametro: null, otras_caracteristicas: "" },
  },
};
// Lo que el servidor crea a partir de lo que confirmó el cliente.
const enOrden = {
  extrusion: { id: 1, material: "PEBD", micraje: "50.00", ancho_extrusion: "40.00", ancho_desdoblado: "40.00", fuelle_izquierdo: "2.00", fuelle_derecho: "2.00", configuracion_pelicula: "tubular", tipo_nucleo: "PVC", peso_bobina: "20.00", metros: "400.00", diametro: null, otras_caracteristicas_bobina: "", tratado: "1 CARA", rodillo: null, refilado: "", laminado: "", medio: "", fuelle: null, fuelle_superior: null, fuelle_inferior: null, largo_desdoblado_bobina: null, largo_doblado_bobina: null },
  flexografia: { id: 2, arte_a: 5, rodillo_cara_a: 3, colores_impresion: ["Rojo"], cantidad_colores: 0, detalles_color: [], tratamiento: "" },
  confeccion: null,
};

const abrir = (extra: object = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <OrdenTrabajoFormulario pedido={{ pedido: { numero: "PED-1" } } as never} line={line as never} onClose={vi.fn()} {...extra} />
  </QueryClientProvider>,
);

async function generar() {
  const user = userEvent.setup();
  const boton = /generar (ot|orden)/i;
  for (let paso = 0; paso < 4 && !screen.queryByRole("button", { name: boton }); paso += 1) {
    await user.click(screen.getByRole("button", { name: /siguiente|continuar/i }));
  }
  await user.click(screen.getByRole("button", { name: boton }));
  await user.click(await screen.findByRole("button", { name: "Sí, generar OT" }));
  await waitFor(() => expect(api.delete).toHaveBeenCalled());
  return Object.fromEntries(api.patch.mock.calls.map(([, datos]) => [datos.area, datos.parametros]));
}

describe("OrdenTrabajoFormulario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation(async (url: string) =>
      url.includes("parametros-ot") ? enOrden : url.includes("borrador") ? { existe: false } : []);
    api.post.mockResolvedValue({ exito: true, orden_produccion_id: 20 });
    api.patch.mockResolvedValue({});
    api.delete.mockResolvedValue({});
  });

  it("sin modificar nada conserva arte, rodillo y medidas del pedido", async () => {
    abrir();
    const guardado = await generar();
    expect(guardado.extrusion).toBeUndefined();
    expect(Object.keys(guardado.flexografia).sort()).toEqual(["cantidad_colores", "detalles_color"]);
  });

  it("guarda lo que el jefe cambia, también en la sección Bobina", async () => {
    abrir();
    fireEvent.change(screen.getByLabelText(/Espesor \(micraje\)/), { target: { value: "60" } });
    fireEvent.change(screen.getByLabelText(/^Ancho\s*cm$/), { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText(/^Metros por rollo/), { target: { value: "500" } });
    fireEvent.change(screen.getByLabelText(/^Otras características/), { target: { value: "Sin empalmes" } });
    const { extrusion } = await generar();
    expect(extrusion).toEqual({ micraje: 60, ancho_desdoblado: "45", ancho_extrusion: "45", metros: 500, otras_caracteristicas_bobina: "Sin empalmes" });
  });

  it("avisa si los kilos son más o menos que los del pedido, sin impedir generar la OT", async () => {
    const user = userEvent.setup();
    abrir({ line: { ...line, cantidad: 5123, cantidad_sin_orden: 5123, unidad_comercial: "unidad", peso_kg: 127.26, peso_unitario_kg: "0.02484" } });
    const kilos = await screen.findByLabelText("Kilos a producir");
    expect(kilos).toHaveValue(127.26);
    fireEvent.change(kilos, { target: { value: "100" } });
    expect(screen.getByText(/27,26 kg menos/)).toBeInTheDocument();
    expect(screen.getByLabelText("Lo que falta")).toHaveValue("otra");
    await user.selectOptions(screen.getByLabelText("Lo que falta"), "esta");
    fireEvent.change(kilos, { target: { value: "130" } });
    expect(screen.getByText(/2,74 kg más/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Lo que falta")).not.toBeInTheDocument();
    await generar();
    expect(api.post).toHaveBeenCalledWith(expect.stringContaining("crear-desde-pedido"),
      { pedido_detalle_id: 7, observaciones: "", kilos_a_producir: 130, resto_en_otra_ot: false });
  });

  it("el Jefe completa el nombre del diseño si la oferta no lo trae, y si lo trae ya aparece", async () => {
    const user = userEvent.setup();
    const diseno = { nombre_cara_a: "", nombre_cara_b: "", comentario: "", archivos: [] };
    const { unmount } = abrir({ line: { ...line, diseno } });
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.type(screen.getByLabelText("Diseño cara A"), "Los Castores");
    const { flexografia } = await generar();
    expect(flexografia).toMatchObject({ nombre_diseno_a: "Los Castores" });
    unmount();
    abrir({ line: { ...line, diseno: { ...diseno, nombre_cara_a: "Osos" } } });
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByLabelText("Diseño cara A")).toHaveValue("Osos");
  });

  it("el aviso de avance guardado sale arriba y se quita al cambiar un dato", async () => {
    api.post.mockResolvedValue({ exito: true, actualizado_en: "2026-12-29T21:04:28Z", lote: null });
    abrir();
    await userEvent.click(await screen.findByRole("button", { name: "Guardar avance" }));
    const aviso = await screen.findByText(/^Avance guardado el/);
    expect(aviso.previousElementSibling?.tagName).toBe("HEADER");
    fireEvent.change(screen.getByLabelText(/Espesor \(micraje\)/), { target: { value: "60" } });
    expect(screen.queryByText(/^Avance guardado el/)).not.toBeInTheDocument();
  });

  it("el Jefe cambia el tratado y se respeta al recuperar el avance y al editar la OT", async () => {
    const { unmount } = abrir();
    expect(screen.getByLabelText("Tratado")).toHaveValue("1 CARA");
    fireEvent.change(screen.getByLabelText("Tratado"), { target: { value: "2 CARAS" } });
    expect((await generar()).extrusion).toEqual({ tratado: "2 CARAS" });
    unmount();

    api.get.mockImplementation(async (url: string) => url.includes("borrador")
      ? { existe: true, observaciones: "", datos_revision: { __parametros_ot: { extrusion: { ...enOrden.extrusion, tratado: "NO" } } } }
      : url.includes("parametros-ot") ? { ...enOrden, extrusion: { ...enOrden.extrusion, tratado: "2 CARAS" } } : []);
    const avance = abrir();
    await waitFor(() => expect(screen.getByLabelText("Tratado")).toHaveValue("NO"));
    avance.unmount();
    abrir({ modo: "edicion", ordenProduccionId: 20 });
    expect(await screen.findByLabelText("Tratado")).toHaveValue("2 CARAS");
  });

  it("el rebobinado se elige junto a la figura final y sale en la ruta de Extrusión", async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    fireEvent.change(screen.getByLabelText("Rebobinado"), { target: { value: "SI" } });
    fireEvent.change(screen.getByLabelText("Rebobinado después de"), { target: { value: "flexografia" } });
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(screen.getByLabelText("Ruta de la orden").textContent).toBe("Ruta:Extrusión→Flexografía→Rebobinado");
    const { extrusion } = await generar();
    expect(extrusion).toEqual({ rebobinado_despues_de: "flexografia" });
  });

  it("con dos caras, el rebobinado puede ir entre una y otra", async () => {
    const user = userEvent.setup();
    const opcion = () => within(screen.getByLabelText("Rebobinado después de")).queryByRole("option", { name: "Flexografía, cara 1" });
    const aRebobinado = async () => {
      await user.click(screen.getByRole("button", { name: "Siguiente" }));
      fireEvent.change(screen.getByLabelText("Rebobinado"), { target: { value: "SI" } });
    };
    const { unmount } = abrir();
    await aRebobinado();
    expect(opcion()).toBeNull();
    unmount();

    const especificacion = line.especificacion_snapshot;
    abrir({ line: { ...line, especificacion_snapshot: { ...especificacion, version: { ...especificacion.version, cara_impresion: "dos_caras" } } } });
    await aRebobinado();
    expect(opcion()).not.toBeNull();
    fireEvent.change(screen.getByLabelText("Rebobinado después de"), { target: { value: "flexografia_cara_1" } });
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(screen.getByLabelText("Ruta de la orden").textContent).toBe("Ruta:Extrusión→Flexografía, cara 1→Rebobinado→Flexografía, cara 2");
  });

  it("al corregir guarda todas las áreas modificadas, con los datos de la bobina", async () => {
    const user = userEvent.setup();
    abrir({ modo: "edicion", ordenProduccionId: 20 });
    fireEvent.change(await screen.findByLabelText(/^Peso/), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText(/^Diámetro\s*cm/), { target: { value: "30" } });
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    const guardado = Object.fromEntries(api.patch.mock.calls.map(([, datos]) => [datos.area, datos.parametros]));
    // Flexografía no cambió: no se envía ni vuelve a abrir la revisión.
    expect(guardado).toEqual({ extrusion: { peso_bobina: null, diametro: "30" } });
  });
});
