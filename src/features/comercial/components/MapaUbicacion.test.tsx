import { useEffect, useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mapa = vi.hoisted(() => ({
  alMover: undefined as ((punto: { lat: number; lng: number }) => void) | undefined,
  mover: vi.fn(),
  buscar: vi.fn(),
  direccionDe: vi.fn(),
  conBuscador: true,
}));
vi.mock("../utils/mapa", async (original) => ({
  ...(await original<typeof import("../utils/mapa")>()),
  cargarServicioMapa: async () => ({
    crearLienzo: async (_: HTMLElement, opciones: { alMover?: typeof mapa.alMover }) => {
      mapa.alMover = opciones.alMover;
      return { mover: mapa.mover, destruir: vi.fn() };
    },
    buscar: mapa.conBuscador ? mapa.buscar : null,
    direccionDe: mapa.conBuscador ? mapa.direccionDe : null,
  }),
}));

import SelectorUbicacion from "./MapaUbicacion";
import { CIUDADES, buscarDepartamento, departamentoDeCiudad, leerCoordenadas } from "../utils/mapa";
import { leerDireccion } from "../utils/mapaGoogle";

type Valor = Parameters<typeof SelectorUbicacion>[0]["value"];
let valor: Valor;
const enviar = vi.fn();
function Prueba({ inicial }: { inicial: Partial<Valor> }) {
  const [value, setValue] = useState<Valor>({ latitud: null, longitud: null, direccion: "", ciudad: "", departamento: "" as Valor["departamento"], ...inicial });
  useEffect(() => { valor = value; });
  return <form onSubmit={(e) => { e.preventDefault(); enviar(); }}><SelectorUbicacion value={value} onChange={(cambios) => setValue((v) => ({ ...v, ...cambios }))} /></form>;
}
const abrir = async (inicial: Partial<Valor> = {}) => {
  render(<Prueba inicial={inicial} />);
  fireEvent.click(screen.getByRole("button", { name: /Marcar en el mapa|Ver o mover/ }));
  await waitFor(() => expect(mapa.alMover).toBeTruthy());
  await waitFor(() => expect(screen.queryByText("Cargando mapa…")).toBeNull());
};
const pulsar = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const buscar = (texto: string) => {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: texto } });
  pulsar("Buscar");
};
const sopocachi = { direccion: "Av. 6 de Agosto", ciudad: "La Paz", departamento: "LP" };

const poner = (lat: number, lng: number) => act(async () => mapa.alMover!({ lat, lng }));
const confirmar = () => pulsar("Confirmar ubicación");

describe("Punto en el mapa", () => {
  beforeEach(() => {
    mapa.alMover = undefined;
    mapa.conBuscador = true;
    mapa.mover.mockReset();
    enviar.mockReset();
    mapa.buscar.mockReset();
    mapa.direccionDe.mockReset().mockResolvedValue(sopocachi);
  });
  afterEach(cleanup);

  it("no cambia el formulario hasta confirmar", async () => {
    await abrir();
    expect((screen.getByRole("button", { name: "Confirmar ubicación" }) as HTMLButtonElement).disabled).toBe(true);
    await poner(-16.5, -68.12);
    expect(screen.getByRole("status").textContent).toMatch(/Av. 6 de Agosto · La Paz/);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(valor).toMatchObject({ latitud: null, direccion: "" });
  });

  it("al confirmar completa la dirección, y la actualiza si nadie la editó", async () => {
    await abrir();
    await poner(-16.5123456789, -68.12);
    confirmar();
    expect(valor).toEqual({ latitud: "-16.512346", longitud: "-68.120000", ...sopocachi });
    mapa.direccionDe.mockResolvedValue({ direccion: "Calle Sucre", ciudad: "Cochabamba", departamento: "CB" });
    mapa.alMover = undefined;
    pulsar("Ver o mover el pin");
    await waitFor(() => expect(mapa.alMover).toBeTruthy());
    await poner(-17.39, -66.15);
    confirmar();
    expect(valor).toMatchObject({ latitud: "-17.390000", direccion: "Calle Sucre", ciudad: "Cochabamba", departamento: "CB" });
  });

  it("no reemplaza la dirección escrita hasta que la ejecutiva lo pide", async () => {
    await abrir({ direccion: "Portón azul, zona Sopocachi" });
    await poner(-16.51, -68.12);
    confirmar();
    expect(valor).toMatchObject({ direccion: "Portón azul, zona Sopocachi", ciudad: "La Paz" });
    pulsar("Usar la dirección del mapa");
    expect(valor.direccion).toBe("Av. 6 de Agosto");
    expect(screen.queryByText(/Según el mapa/)).toBeNull();
  });

  it("departamento y ciudad siguen al pin aunque ya estuvieran escritos", async () => {
    await abrir({ direccion: "Portón azul", ciudad: "Cochabamba", departamento: "CB" });
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("Portón azul, Cochabamba");
    await poner(-16.51, -68.12);
    confirmar();
    expect(valor).toMatchObject({ direccion: "Portón azul", ciudad: "La Paz", departamento: "LP" });
  });

  it("usa la dirección del último pin aunque la anterior llegue tarde", async () => {
    let tarde!: (datos: typeof sopocachi) => void;
    mapa.direccionDe.mockReturnValueOnce(new Promise((listo) => { tarde = listo; }));
    await abrir();
    await poner(-17.39, -66.15);
    await poner(-16.51, -68.12);
    await act(async () => tarde({ direccion: "Calle Sucre", ciudad: "Cochabamba", departamento: "CB" }));
    confirmar();
    expect(valor).toMatchObject({ latitud: "-16.510000", ...sopocachi });
  });

  it("al elegir un resultado usa su dirección sin otra consulta", async () => {
    mapa.buscar.mockResolvedValue([{ nombre: "Plaza Avaroa, La Paz", punto: { lat: -16.5105, lng: -68.1271 }, datos: sopocachi }]);
    await abrir();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "plaza avaroa" } });
    expect(mapa.buscar).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "Plaza Avaroa, La Paz" }));
    confirmar();
    expect(valor).toEqual({ latitud: "-16.510500", longitud: "-68.127100", ...sopocachi });
    expect(mapa.direccionDe).not.toHaveBeenCalled();
    expect(enviar).not.toHaveBeenCalled();
  });

  it("conserva la dirección del resultado si el pin se ajusta cerca y el servicio falla", async () => {
    mapa.buscar.mockResolvedValue([{ nombre: "Plaza Avaroa", punto: { lat: -16.5105, lng: -68.1271 }, datos: sopocachi }]);
    mapa.direccionDe.mockRejectedValue(new Error("sin facturación"));
    await abrir();
    buscar("plaza avaroa");
    fireEvent.click(await screen.findByRole("button", { name: "Plaza Avaroa" }));
    await poner(-16.5112, -68.1275);
    expect(screen.getByRole("status").textContent).toMatch(/Dirección aproximada/);
    await poner(-17.39, -66.15);
    expect(screen.getByRole("alert").textContent).toMatch(/no se pudo obtener/);
    await poner(-16.5112, -68.1275);
    confirmar();
    expect(valor).toEqual({ latitud: "-16.511200", longitud: "-68.127500", ...sopocachi });
  });

  it("sin buscador configurado igual acepta coordenadas", async () => {
    mapa.conBuscador = false;
    await abrir();
    buscar("plaza avaroa");
    expect(screen.getByRole("alert").textContent).toMatch(/solo se pueden pegar coordenadas/);
    buscar("-16.5105, -68.1271");
    confirmar();
    expect(valor).toMatchObject({ latitud: "-16.510500", longitud: "-68.127100", direccion: "" });
  });

  it("si falla la dirección, avisa y permite confirmar el pin", async () => {
    mapa.direccionDe.mockRejectedValue(new Error("sin facturación"));
    await abrir();
    await poner(-16.51, -68.12);
    expect(screen.getByRole("alert").textContent).toMatch(/El pin está marcado/);
    confirmar();
    expect(valor).toMatchObject({ latitud: "-16.510000", direccion: "" });
  });
});

describe("Lectura de datos del mapa", () => {
  it("si Google no conoce la calle, usa el nombre del lugar y nunca un «0»", () => {
    const elAlto = { texto: "El Alto", types: ["locality"] };
    const cero = { texto: "0", types: ["street_number"] };
    const calle = { texto: "Av. 6 de Marzo", types: ["route"] };
    expect(leerDireccion([cero, elAlto], "0, El Alto, Bolivia", "Inplaz").direccion).toBe("Inplaz");
    expect(leerDireccion([elAlto], "F2X5+8Q, El Alto, Bolivia", "Inplaz").direccion).toBe("Inplaz");
    expect(leerDireccion([cero, calle, elAlto], "Av. 6 de Marzo 0, El Alto", "Inplaz").direccion).toBe("Av. 6 de Marzo");
    expect(leerDireccion([{ texto: "120", types: ["street_number"] }, calle], "", "Inplaz").direccion).toBe("Av. 6 de Marzo 120");
    expect(leerDireccion([elAlto], "Parque Industrial, El Alto", "Inplaz").direccion).toBe("Parque Industrial");
    expect(leerDireccion([cero, elAlto]).direccion).toBe("");
  });

  it("reconoce coordenadas y enlaces de Google Maps", () => {
    const punto = { lat: -16.5105, lng: -68.1271 };
    for (const texto of [
      "-16.5105, -68.1271", "(-16.5105,-68.1271)", "https://maps.google.com/?q=-16.5105,-68.1271",
      "https://www.google.com/maps?q=-16.5105%2C-68.1271&z=17", "https://www.google.com/maps/@-16.5105,-68.1271,17z",
      "https://www.google.com/maps/place/X/@-16.6,-68.2,17z/data=!3m1!4b1!3d-16.5105!4d-68.1271",
    ]) expect(leerCoordenadas(texto), texto).toEqual(punto);
    for (const texto of ["", "Av. Arce 2433", "-96.5, -68.1", "https://maps.app.goo.gl/abc123"]) expect(leerCoordenadas(texto), texto).toBeNull();
  });

  it("reconoce el departamento de una ciudad", () => {
    expect(["el alto", " Guayaramerin ", "Santa Cruz", "Sucre", "Lima", ""].map(departamentoDeCiudad)).toEqual(["LP", "BN", "SC", "CH", "", ""]);
    expect(new Set(CIUDADES.map(({ nombre }) => nombre)).size).toBe(CIUDADES.length);
  });

  it("reconoce el departamento aunque cambie la escritura", () => {
    expect(["Departamento de La Paz", "Potosi", "El Beni", "Lima"].map(buscarDepartamento)).toEqual(["LP", "PT", "BN", ""]);
  });
});
