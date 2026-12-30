import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RevisionTecnicaOferta, RevisionTecnicaProducto } from "@/features/comercial/comercial.types";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/api.config", () => ({ api }));
const sesion = vi.hoisted(() => ({ rol: "Jefe de Producción" }));
vi.mock("@/app/store/auth.store", () => ({
  useAuthStore: (elegir: (estado: unknown) => unknown) => elegir({ roles: [{ name: sesion.rol }], hasPermission: () => true }),
}));

import RevisionTecnicaPage from "./RevisionTecnicaPage";
import { fichaDe } from "./revision-tecnica.model";

const producto = (id: number, nombre: string, extra: Partial<RevisionTecnicaProducto> = {}): RevisionTecnicaProducto => ({
  id, revision: 1, cotizacion_detalle: id, pedido_detalle: null, estado: "pendiente", observacion_tecnica: "", evaluador: null, fecha_evaluacion: null, created_at: "2026-12-28T12:00:00Z",
  producto: { tipo: "solicitado", nombre, version: { material: "PEBD", micraje: "50.00" } }, ...extra,
});
const revision = (id: number, cliente: string, productos: RevisionTecnicaProducto[], extra: Partial<RevisionTecnicaOferta> = {}): RevisionTecnicaOferta => ({
  id, cotizacion_version: id, pedido_version_aceptada: null, pedido: null, version_aceptada: null, estado: "pendiente", responsable_produccion: null, observacion_general: "",
  cotizacion: { id, numero: `COT-${id}`, version_id: id, version: 1, cliente, moneda: "BOB", precio_total: "100.00", estado: "borrador" },
  fecha_inicio: null, fecha_finalizacion: null, created_at: `2026-12-${10 + id}T12:00:00Z`, updated_at: "", productos, ...extra,
});

let revisiones: RevisionTecnicaOferta[];

function abrir(lista: RevisionTecnicaOferta[], url = "/produccion/revisiones-tecnicas") {
  revisiones = lista;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><RevisionTecnicaPage /></MemoryRouter></QueryClientProvider>);
  return userEvent.setup();
}
const enLista = async () => within(await screen.findByRole("region", { name: "Lista de revisiones" }));
const enDetalle = () => within(screen.getByRole("region", { name: "Detalle de revisión" }));

describe("RevisionTecnicaPage", () => {
  beforeEach(() => {
    sesion.rol = "Jefe de Producción";
    api.get.mockReset().mockImplementation((ruta: string) => {
      const id = Number(/(\d+)\/$/.exec(ruta)?.[1]);
      return Promise.resolve(id ? revisiones.find(r => r.id === id) : revisiones.filter(r => r.id !== 99));
    });
    // Igual que el servidor: un solo producto observado deja observada toda la revisión.
    api.post.mockReset().mockImplementation((ruta: string, cuerpo: { observacion_tecnica?: string }) => {
      const id = Number(/(\d+)\/\w+\/$/.exec(ruta)![1]);
      revisiones = revisiones.map(r => {
        if (!r.productos.some(p => p.id === id)) return r;
        const productos = r.productos.map(p => (p.id === id ? { ...p, estado: ruta.endsWith("/aprobar/") ? "aprobado" as const : "observado" as const, observacion_tecnica: cuerpo.observacion_tecnica ?? "" } : p));
        return { ...r, productos, estado: productos.some(p => p.estado === "observado") ? "observada" : productos.every(p => p.estado === "aprobado") ? "aprobada" : "pendiente" };
      });
      return Promise.resolve({});
    });
  });

  it("abre la más reciente por evaluar y pide confirmar antes de aprobar", async () => {
    const user = abrir([revision(3, "Nuevo", [producto(30, "Bolsa C")]), revision(1, "Antiguo", [producto(10, "Bolsa A")])]);
    const filas = (await enLista()).getAllByRole("button");
    expect(filas[0]).toHaveTextContent("Nuevo");
    expect(filas[0]).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Aprobar Bolsa C" }));
    expect(api.post).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Sí, aprobar" }));
    expect(api.post).toHaveBeenCalledWith("/produccion/revision-tecnica-productos/30/aprobar/", {});
  });

  it("al terminar se queda en la misma revisión y ofrece la siguiente", async () => {
    const user = abrir([revision(1, "Andina", [producto(10, "Bolsa A")]), revision(2, "Del Sur", [producto(20, "Bolsa B")])]);
    await enLista();
    await user.click(screen.getByRole("button", { name: "Aprobar Bolsa A" }));
    await user.click(screen.getByRole("button", { name: "Sí, aprobar" }));
    const siguiente = await screen.findByRole("button", { name: /Siguiente: COT-2/ });
    expect(enDetalle().getByRole("heading", { name: "Andina" })).toBeInTheDocument();
    await user.click(siguiente);
    expect(enDetalle().getByRole("heading", { name: "Del Sur" })).toBeInTheDocument();
  });

  it("una revisión observada con productos sin evaluar sigue por evaluar", async () => {
    const user = abrir([revision(1, "Andina", [producto(10, "Bolsa A"), producto(11, "Bolsa B")])]);
    await enLista();
    await user.click(screen.getByRole("button", { name: "Observar Bolsa A" }));
    await user.click(screen.getByRole("button", { name: "Enviar observación" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe qué hay que corregir.");
    expect(api.post).not.toHaveBeenCalled();
    await user.type(screen.getByRole("textbox", { name: "¿Qué hay que corregir?" }), "Muy ancha");
    await user.click(screen.getByRole("button", { name: "Enviar observación" }));
    expect(api.post).toHaveBeenCalledWith("/produccion/revision-tecnica-productos/10/observar/", { observacion_tecnica: "Muy ancha" });
    expect(await screen.findByText(/Bolsa A: observado. Falta 1 producto/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Por evaluar (1)" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Observadas (0)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aprobar Bolsa B" })).toBeInTheDocument();
  });

  it("si el servidor rechaza, muestra el motivo y conserva lo escrito", async () => {
    const user = abrir([revision(1, "Andina", [producto(10, "Bolsa A")])]);
    await enLista();
    api.post.mockRejectedValueOnce(new Error("Este producto ya fue evaluado."));
    await user.click(screen.getByRole("button", { name: "Observar Bolsa A" }));
    await user.type(screen.getByRole("textbox", { name: "¿Qué hay que corregir?" }), "Muy ancha");
    await user.click(screen.getByRole("button", { name: "Enviar observación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Este producto ya fue evaluado.");
    expect(screen.getByRole("textbox", { name: "¿Qué hay que corregir?" })).toHaveValue("Muy ancha");
  });

  it("no deja evaluar una cotización que ya salió de borrador ni a quien no es Jefe de Producción", async () => {
    const enviada = revision(1, "Andina", [producto(10, "Bolsa A")]);
    enviada.cotizacion!.estado = "enviada";
    abrir([enviada], "/produccion/revisiones-tecnicas?revision=1");
    expect(await screen.findByText(/ya no está en borrador/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Por evaluar (0)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Aprobar Bolsa/ })).not.toBeInTheDocument();
  });

  it("sin el rol, solo consulta", async () => {
    sesion.rol = "Ejecutivo";
    abrir([revision(1, "Andina", [producto(10, "Bolsa A")])]);
    expect(await screen.findByText("Solo el Jefe de Producción puede evaluar.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Aprobar Bolsa/ })).not.toBeInTheDocument();
  });

  it("el enlace de un aviso abre su revisión aunque no esté en la lista", async () => {
    abrir([revision(1, "Andina", [producto(10, "Bolsa A")]), revision(99, "Histórico", [producto(90, "Bolsa Z")])], "/produccion/revisiones-tecnicas?revision=99");
    expect(await screen.findByRole("heading", { name: "Histórico" })).toBeInTheDocument();
  });

  it("muestra por qué salió no viable y lo observado en la versión anterior", async () => {
    const maquina = (equipo: string, min: number, max: number) => ({
      equipo_id: min, equipo, resultado: "no_viable", criterios_evaluados: [{ criterio: "ancho", cumple: false, valor_solicitado: 95, valor_capacidad: { min, max } }],
    });
    abrir([revision(1, "Andina", [producto(10, "Bolsa A", {
      motivos_no_viable: [{ proceso: "extrusion", maquinas: [maquina("Naranja", 7, 65), maquina("La Grande", 100, 250)] }, { proceso: "confeccion", maquinas: [] }],
      observacion_anterior: { version: 1, observacion: "Muy ancha", corregido: false },
    })])]);
    const resumen = within((await screen.findByText("La Grande, la más cercana:")).closest("li")!);
    expect(resumen.getByText("Extrusión")).toBeInTheDocument();
    expect(resumen.getByText("Ancho 95 cm")).toBeInTheDocument();
    expect(resumen.getByText("100 a 250 cm")).toBeInTheDocument();
    expect(screen.getByText("Ver todas las máquinas").closest("details")).not.toHaveAttribute("open");
    expect(screen.getByText("ancho de 7 a 65 cm")).toBeInTheDocument();
    expect(screen.getByText(/Ninguna máquina registrada trabaja este material/)).toBeInTheDocument();
    expect(screen.getByText(/Observado en la V01, sin cambios desde entonces/).closest("p")).toHaveTextContent("Muy ancha");
  });

  it("con una versión más nueva, la anterior es historial y solo está en «Todas»", async () => {
    const vieja = revision(1, "Andina", [producto(10, "Bolsa A"), producto(11, "Bolsa B", { estado: "observado" })], { estado: "observada" });
    vieja.cotizacion!.es_ultima = false;
    const user = abrir([vieja]);
    expect(await screen.findByRole("button", { name: "Por evaluar (0)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Observadas (0)" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Todas (1)" }));
    expect(screen.getByText(/Hay una versión más nueva/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Aprobar Bolsa/ })).not.toBeInTheDocument();
  });

  it("busca sin importar tildes ni mayúsculas", async () => {
    const user = abrir([revision(1, "Panadería Sucre", [producto(10, "Bolsa A")]), revision(2, "Del Sur", [producto(20, "Bobina B")])]);
    const lista = await enLista();
    await user.type(screen.getByRole("searchbox"), "panaderia");
    expect(lista.getAllByRole("button")).toHaveLength(1);
    expect(lista.getByRole("button")).toHaveTextContent("Panadería Sucre");
  });
});

describe("fichaDe", () => {
  const valor = (s: Parameters<typeof fichaDe>[0], campo: string) => fichaDe(s).flatMap(g => g.datos).find(d => d.campo === campo)?.valor;

  it("pone unidades, traduce códigos y dice que no es apto para alimentos", () => {
    const s = {
      tipo: "solicitado" as const,
      version: { material: "PEBD", micraje: "50.00", apto_alimento: false, impresion: false, tratamiento_impresion: "solido" },
      especificacion_bolsa: { ancho_doblado: "35.50", largo_doblado: "0.00", fuelle: true, fuelle_izquierdo: "5.00", fuelle_derecho: "5.00", pestana: "sin_pestana" },
    };
    expect(valor(s, "Ancho doblado")).toBe("35,5 cm");
    expect(valor(s, "Largo doblado")).toBeUndefined();
    expect(valor(s, "Micraje")).toBe("50 micras");
    expect(valor(s, "Fuelle")).toBe("5 cm a cada lado");
    expect(valor(s, "Pestaña")).toBe("Sin pestaña");
    expect(valor(s, "Apto para alimentos")).toBe("No");
    expect(valor(s, "Impresión")).toBe("Sin impresión");
    expect(valor(s, "Tratamiento")).toBeUndefined();
  });

  it("esconde los números internos, pero no pierde un dato que no conoce", () => {
    const s = { tipo: "solicitado" as const, version: { id: 7, version: 2, categoria_producto: 3, material_cotizador: 4, diseno: 12, fecha_version: "2026-12-28", dato_nuevo: "algo" } };
    expect(fichaDe(s)).toEqual([{ titulo: "Otros datos", datos: [{ campo: "Dato nuevo", valor: "Algo" }] }]);
  });
});
