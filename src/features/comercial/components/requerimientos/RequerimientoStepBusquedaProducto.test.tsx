import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const buscar = vi.hoisted(() => vi.fn());
vi.mock("@/features/productos/productos.hooks", () => ({ useBuscarProductosCatalogo: buscar, useSubirFoto: () => ({ mutate: vi.fn(), isPending: false, error: null }) }));

import RequerimientoStepBusquedaProducto from "./RequerimientoStepBusquedaProducto";

const producto = {
  version_id: 3, producto_codigo: "B1", producto_nombre: "BLS NEGRA", material: "PEBD", color_bolsa: "NEGRO", micraje: "35.00", impresion: false,
  especificacion_bolsa: { ancho_desdoblado: "50.00", largo_desdoblado: "60.00", ancho_doblado: "40", largo_doblado: "60" },
};
const opciones = {
  material: [{ valor: "PEBD", total: 20 }, { valor: "PEAD", total: 18 }], color: [{ valor: "NEGRO", total: 9 }, { valor: "NARANJA", total: 2 }, { valor: "ROJO", total: 1 }], micraje: [{ valor: "35.00", total: 4 }],
  capas: [], impresion: [{ valor: true, total: 5 }], fuelle: [], troquel: [{ valor: "CAMISETA", total: 3 }, { valor: "RINONERA", total: 1 }],
};
const respuesta = (cambios = {}) => ({ isLoading: false, isFetching: false, error: null, data: { productos: [producto], cantidad: 38, pagina: 1, por_pagina: 12, total_paginas: 4, opciones, ...cambios } });
const abrir = () => render(<RequerimientoStepBusquedaProducto product="bag" onCreateNew={vi.fn()} />);
const ultima = () => buscar.mock.lastCall?.[0];
const tocar = (nombre: RegExp) => fireEvent.click(screen.getByRole("button", { name: nombre }));

beforeEach(() => { buscar.mockReturnValue(respuesta()); });
afterEach(() => { cleanup(); buscar.mockReset(); });

const color = () => screen.getByRole("combobox", { name: "Color" });
const escribir = (campo: HTMLElement, value: string) => fireEvent.change(campo, { target: { value } });

it("bolsas de baja y color negro: elige el material y escribe el color", async () => {
  abrir();
  escribir(screen.getByLabelText("Material"), "PEBD");
  escribir(color(), "ne");
  expect(screen.getAllByRole("option", { name: /Negro|Naranja|Rojo/ })).toHaveLength(1);
  fireEvent.keyDown(color(), { key: "Enter" });
  await waitFor(() => expect(ultima()).toMatchObject({ categoria: "bolsas", material: "PEBD", color: "NEGRO", pagina: 1 }));
  expect(screen.getByText("50 × 60 cm")).toBeTruthy();
  tocar(/Quitar filtro Color negro/);
  await waitFor(() => expect(ultima()).toMatchObject({ material: "PEBD", color: undefined }));
});

it("deja ver todas las páginas y un filtro nuevo vuelve a la primera", async () => {
  abrir();
  expect(screen.getByText("Del 1 al 12 de 38")).toBeTruthy();
  tocar(/Siguiente/);
  await waitFor(() => expect(ultima().pagina).toBe(2));
  fireEvent.click(within(screen.getByRole("group", { name: "Impresión" })).getByRole("button", { name: "Sí" }));
  await waitFor(() => expect(ultima()).toMatchObject({ pagina: 1, impresion: true }));
});

it("si no hay la medida exacta, ofrece las parecidas", async () => {
  buscar.mockReturnValue(respuesta({ productos: [], cantidad: 0, total_paginas: 0 }));
  abrir();
  escribir(screen.getByLabelText("Ancho (cm)"), "50");
  await waitFor(() => expect(ultima()).toMatchObject({ ancho_bolsa_min: 50, ancho_bolsa_max: 50 }));
  tocar(/Buscar medidas parecidas/);
  await waitFor(() => expect(ultima()).toMatchObject({ ancho_bolsa_min: 45, ancho_bolsa_max: 55 }));
});

it("muestra la foto; si falta o no carga, un dibujo, y deja subirla en el detalle", () => {
  abrir();
  expect(screen.getByRole("img", { name: /Sin foto/ })).toBeTruthy();
  tocar(/^Detalles$/);
  expect(screen.getByRole("button", { name: "Subir foto" })).toBeTruthy();
  cleanup();
  buscar.mockReturnValue(respuesta({ productos: [{ ...producto, imagen: "/media/a.jpg" }] }));
  abrir();
  fireEvent.error(screen.getByRole("img", { name: "Foto de BLS NEGRA" }));
  expect(screen.getByRole("img", { name: /Sin foto/ })).toBeTruthy();
});

it("el color escrito a medias se avisa o se completa, nunca busca algo que no existe", async () => {
  abrir();
  fireEvent.focus(color());
  escribir(color(), "nego");
  expect(screen.getByText("No hay productos de ese color.")).toBeTruthy();
  fireEvent.blur(color());
  expect((color() as HTMLInputElement).value).toBe("");
  escribir(color(), "roj");
  fireEvent.blur(color());
  await waitFor(() => expect(ultima().color).toBe("ROJO"));
});

it("pide la medida del fuelle solo si lleva, y «No» la borra", async () => {
  abrir();
  const fuelle = within(screen.getByRole("group", { name: "Fuelle" }));
  expect(screen.queryByLabelText("Fuelle izquierdo (cm)")).toBeNull();
  fireEvent.click(fuelle.getByRole("button", { name: "Sí" }));
  escribir(screen.getByLabelText("Fuelle izquierdo (cm)"), "5");
  escribir(screen.getByLabelText("Fuelle derecho (cm)"), "8");
  await waitFor(() => expect(ultima()).toMatchObject({ fuelle: true, fuelle_izquierdo: "5", fuelle_derecho: "8" }));
  fireEvent.click(fuelle.getByRole("button", { name: "No" }));
  await waitFor(() => expect(ultima()).toMatchObject({ fuelle: false, fuelle_izquierdo: undefined, fuelle_derecho: undefined }));
});

it("ofrece todos los troqueles y capas, aunque no tengan productos, y conserva los antiguos", async () => {
  abrir();
  const textos = (campo: string) => within(screen.getByLabelText(campo)).getAllByRole("option").map((opcion) => opcion.textContent);
  expect(textos("Capas")).toEqual(["Todos", "Monocapa (0)", "Bicapa (0)", "Tricapa (0)"]);
  expect(textos("Troquel")).toHaveLength(13);
  expect(textos("Troquel")).toEqual(expect.arrayContaining(["Camiseta (3)", "Con asa (0)", "Manga (0)", "Rinonera (1)"]));
  escribir(screen.getByLabelText("Troquel"), "camiseta");
  await waitFor(() => expect(ultima().tipo_troquel).toBe("camiseta"));
});

it("la foto del detalle se amplía y Escape la cierra sin cerrar el detalle", () => {
  buscar.mockReturnValue(respuesta({ productos: [{ ...producto, imagen: "/media/foto.jpg" }] }));
  abrir();
  tocar(/^Detalles$/);
  tocar(/Ampliar foto/);
  expect(screen.getByRole("button", { name: "Cerrar foto" })).toBeTruthy();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("button", { name: "Cerrar foto" })).toBeNull();
  expect(screen.getByRole("dialog", { name: "Detalles de BLS NEGRA" })).toBeTruthy();
});

it("sin foto no ofrece ampliar", () => {
  abrir();
  tocar(/^Detalles$/);
  expect(screen.queryByRole("button", { name: "Ampliar foto" })).toBeNull();
});
