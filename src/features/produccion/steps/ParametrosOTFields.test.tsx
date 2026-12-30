import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api/api.config";
import type { ParametrosConfeccionOT, ParametrosExtrusionOT, ParametrosFlexografiaOT } from "../ordenes-trabajo-api";
import { ConfeccionOTFields, ExtrusionOTFields, FlexografiaOTFields } from "./ParametrosOTFields";

let actual: Record<string, unknown>;

function Formulario({ inicial, conFlexografia }: { inicial: object; conFlexografia?: boolean }) {
  const [value, setValue] = useState({
    ancho_desdoblado: "40.00", ancho_extrusion: "27.00", fuelle: true,
    fuelle_izquierdo: "5.00", fuelle_derecho: "8.00", fuelle_superior: null, fuelle_inferior: null,
    ...inicial,
  } as ParametrosExtrusionOT);
  actual = value as unknown as Record<string, unknown>;
  return (
    <ExtrusionOTFields
      value={value}
      conFlexografia={conFlexografia}
      onChange={(campo, valor) => setValue((antes) => ({ ...antes, [campo]: valor }))}
    />
  );
}

const abrir = (inicial: object = {}) => render(<Formulario inicial={inicial} />);
const escribir = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("ExtrusionOTFields: fuelles", () => {
  it("cambia cada fuelle por separado y recalcula el ancho plegado", () => {
    abrir();
    escribir(/Fuelle 1/, "6");
    expect(actual).toMatchObject({ fuelle_izquierdo: 6, fuelle_derecho: "8.00", ancho_extrusion: 26 });
    escribir(/Fuelle 2/, "7.5");
    expect(actual).toMatchObject({ fuelle_izquierdo: 6, fuelle_derecho: 7.5, ancho_extrusion: 26.5 });
  });

  it("no junta los dos fuelles si coinciden mientras se escribe", () => {
    abrir();
    escribir(/Fuelle 1/, "8");
    escribir(/Fuelle 1/, "8.5");
    expect(actual).toMatchObject({ fuelle_izquierdo: 8.5, fuelle_derecho: "8.00", ancho_extrusion: 23.5 });
  });

  it("los campos siguen visibles al borrar las medidas", () => {
    abrir();
    escribir(/Fuelle 1/, "");
    escribir(/Fuelle 2/, "");
    expect(actual).toMatchObject({ fuelle_izquierdo: null, fuelle_derecho: null, ancho_extrusion: 40 });
    expect(screen.getByLabelText(/¿Lleva fuelle/)).toBeInTheDocument();
    escribir(/Fuelle 1/, "3");
    expect(actual).toMatchObject({ fuelle: true, fuelle_izquierdo: 3, ancho_extrusion: 37 });
  });

  it("un fuelle simétrico descuenta los dos lados", () => {
    abrir({ fuelle_derecho: "5.00", ancho_extrusion: "30.00" });
    escribir(/^Fuelle\s*cm$/, "6");
    expect(actual).toMatchObject({ fuelle_izquierdo: 6, fuelle_derecho: 6, ancho_extrusion: 28 });
  });

  it("si lleva fuelle y no hay medidas, deja escribirlas", () => {
    abrir({ fuelle: false, fuelle_izquierdo: null, fuelle_derecho: null, ancho_desdoblado: "76" });
    expect(screen.queryByLabelText(/Fuelle 1/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/¿Lleva fuelle/), { target: { value: "true" } });
    escribir(/Fuelle 1/, "8");
    escribir(/Fuelle 2/, "8");
    expect(actual).toMatchObject({ fuelle: true, fuelle_izquierdo: 8, fuelle_derecho: 8, ancho_extrusion: 60 });
  });

  it("cambia los fuelles superior e inferior", () => {
    abrir({ fuelle_superior: "2.00", fuelle_inferior: "3.00" });
    escribir(/Fuelle superior/, "4");
    expect(actual).toMatchObject({ fuelle_superior: 4, fuelle_inferior: "3.00", ancho_extrusion: "27.00" });
  });
});

describe("ExtrusionOTFields: refilado", () => {
  const elegir = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const ruta = () => screen.getByLabelText("Ruta de la orden").textContent;

  it("se elige, no se escribe, y arma la ruta; el rebobinado no se pide aquí", () => {
    render(<Formulario conFlexografia inicial={{ refilado: "", refilado_despues_de: "", rebobinado_despues_de: "flexografia" }} />);
    expect(ruta()).toBe("Ruta:Extrusión→Flexografía→Rebobinado→Confección");
    expect(screen.queryByLabelText("Rebobinado")).toBeNull();
    expect(screen.queryByLabelText("Refilado después de")).toBeNull();
    elegir("Refilado", "SI");
    expect(ruta()).toBe("Ruta:Extrusión→Refilado→Flexografía→Rebobinado→Confección");
    expect(actual).toMatchObject({ refilado: "SI", refilado_despues_de: "extrusion", rebobinado_despues_de: "flexografia" });
    elegir("Refilado", "NO");
    expect(actual).toMatchObject({ refilado: "NO", refilado_despues_de: "", rebobinado_despues_de: "flexografia" });
  });

  it("el rebobinado entre cara y cara parte Flexografía en dos", () => {
    render(<Formulario conFlexografia inicial={{ refilado: "SI", refilado_despues_de: "flexografia", rebobinado_despues_de: "flexografia_cara_1" }} />);
    expect(ruta()).toBe("Ruta:Extrusión→Flexografía, cara 1→Rebobinado→Flexografía, cara 2→Refilado→Confección");
  });

  it("sin impresión no pregunta el lugar y conserva el texto de una OT antigua", () => {
    render(<Formulario inicial={{ refilado: "Un lado", refilado_despues_de: "", rebobinado_despues_de: "" }} />);
    expect(screen.getByLabelText("Refilado")).toHaveValue("Un lado");
    expect(ruta()).toBe("Ruta:Extrusión→Confección");
    elegir("Refilado", "SI");
    expect(screen.queryByLabelText("Refilado después de")).toBeNull();
    expect(ruta()).toBe("Ruta:Extrusión→Refilado→Confección");
  });
});

describe("FlexografiaOTFields: anilox en una sola casilla", () => {
  let colores: ParametrosFlexografiaOT["detalles_color"] = [];

  function Flexografia() {
    const [value, setValue] = useState({ colores_impresion: [], detalles_color: [], figura_final: null } as unknown as ParametrosFlexografiaOT);
    colores = value.detalles_color;
    return (
      <FlexografiaOTFields value={value} carasImpresion="una_cara"
        onChange={(campo, valor) => setValue((antes) => ({ ...antes, [campo]: valor }))} />
    );
  }
  const anilox = () => screen.getByLabelText("Anilox lineatura y BCM color 1");
  const escribirAnilox = (value: string) => fireEvent.change(anilox(), { target: { value } });

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("sin red"))));
    render(<Flexografia />);
  });

  it("guarda lineatura y BCM por separado y conserva lo escrito", () => {
    escribirAnilox("400 / ");
    expect(anilox()).toHaveValue("400 / ");
    escribirAnilox("400 / 3,5");
    expect(colores[0]).toMatchObject({ lpi: "400", bcm: "3.5" });
    expect(anilox()).toHaveValue("400 / 3,5");
    escribirAnilox("");
    expect(colores[0]).toMatchObject({ lpi: null, bcm: null });
  });

  it("avisa si no se entiende y no guarda un dato equivocado", () => {
    escribirAnilox("400 x 3");
    expect(screen.getByText(/No se guardará/)).toBeInTheDocument();
    expect(anilox()).toHaveValue("400 x 3");
    expect(colores[0]).toMatchObject({ lpi: null, bcm: null });
  });
});

describe("FlexografiaOTFields: rodillo sugerido", () => {
  const rodillo = (id: number, maquina: string, numero: string, sirve: boolean, detalle: string) =>
    ({ id, codigo: `${maquina}-${numero}`, identificacion: numero, maquina, sirve, detalle, observaciones: "" });
  const alCambiar = vi.fn();

  async function abrirRodillo(value: object, oferta?: string, caras: "una_cara" | "dos_caras" = "una_cara") {
    alCambiar.mockClear();
    vi.spyOn(api, "get").mockImplementation((async (url: string) => url.includes("sugeridos")
      ? [rodillo(2, "ROJA", "40", true, "vuelta 41 cm"), rodillo(1, "AZUL", "39.7", true, "vuelta 40,4 cm"), rodillo(3, "AZUL", "65", false, "no calza con 41 cm"), rodillo(4, "ROJA", "65", false, "no calza con 41 cm")]
      : []) as never);
    render(<FlexografiaOTFields carasImpresion={caras} medidas={{ largo_desdoblado: "41" }} onChange={alCambiar}
      rodilloOferta={oferta === undefined ? undefined : { a: oferta, b: "" }}
      value={{ colores_impresion: [], detalles_color: [], figura_final: null, rodillo_cara_a: null, ...value } as unknown as ParametrosFlexografiaOT} />);
    await screen.findAllByText(/AZUL|Sugeridos/);
  }
  const buscar = (texto: string, cara = "A") => {
    const campo = screen.getByRole("combobox", { name: `Rodillo cara ${cara}` });
    fireEvent.focus(campo);
    fireEvent.change(campo, { target: { value: texto } });
    return campo;
  };
  const filas = () => screen.queryAllByRole("option", { selected: false }).filter((fila) => fila.tagName === "LI").map((fila) => fila.textContent);

  it("muestra el que eligió la ejecutiva y el jefe puede cambiarlo", async () => {
    await abrirRodillo({}, "AZUL-39.7");
    expect(screen.getByRole("group", { name: "Rodillo cara A" })).toHaveTextContent("AZUL 39.7");
    fireEvent.click(screen.getByRole("button", { name: "Cambiar rodillo cara a" }));
    // Mientras busca no se pierde el que ya estaba.
    expect(alCambiar).not.toHaveBeenCalled();
    buscar("roja 65");
    fireEvent.click(screen.getByRole("option", { name: /ROJA 65/ }));
    expect(alCambiar).toHaveBeenCalledWith("rodillo_cara_a", 4);
  });

  it("un número que está en las dos máquinas no se elige solo", async () => {
    await abrirRodillo({});
    const campo = buscar("65");
    expect(filas()).toHaveLength(2);
    expect(screen.getByText(/elige cuál/)).toBeInTheDocument();
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(alCambiar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "AZUL" }));
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(alCambiar).toHaveBeenCalledWith("rodillo_cara_a", 3);
  });

  it("avisa que lo escrito no se guarda si no se elige", async () => {
    await abrirRodillo({});
    fireEvent.blur(buscar("99"));
    expect(screen.getByRole("alert")).toHaveTextContent("«99» no se guarda");
    expect(alCambiar).not.toHaveBeenCalled();
  });

  it("sin elección propone los que mejor calzan", async () => {
    await abrirRodillo({});
    fireEvent.click(screen.getByRole("button", { name: "ROJA 40" }));
    expect(alCambiar).toHaveBeenCalledWith("rodillo_cara_a", 2);
  });

  it("la cara B solo ofrece la máquina de la cara A", async () => {
    await abrirRodillo({ rodillo_cara_a: 2 }, undefined, "dos_caras");
    buscar("", "B");
    expect(filas().every((fila) => fila?.startsWith("ROJA"))).toBe(true);
    expect(filas()).toHaveLength(2);
  });

  it("lo que ya tiene la OT manda, y avisa si no es recomendado o es de otra máquina", async () => {
    await abrirRodillo({ rodillo_cara_a: 3, rodillo_cara_b: 2 }, "AZUL-39.7", "dos_caras");
    expect(screen.getByRole("group", { name: "Rodillo cara A" })).toHaveTextContent("No recomendado: no calza con 41 cm");
    expect(screen.getByRole("group", { name: "Rodillo cara B" })).toHaveTextContent("La cara A usa la máquina AZUL");
  });
});

it("FlexografiaOTFields pide la ubicación del arte solo en la cara dimensionada", async () => {
  vi.spyOn(api, "get").mockResolvedValue([] as never);
  const alCambiar = vi.fn();
  function Formulario() {
    const [value, setValue] = useState({ colores_impresion: [], detalles_color: [], distancias_arte_cara_a: {}, distancias_arte_cara_b: null } as unknown as ParametrosFlexografiaOT);
    return <FlexografiaOTFields value={value} carasImpresion="dos_caras" tipoImpresionProducto="dimensionada" tipoImpresionCaraB="corrida" medidas={{ largo_desdoblado: "35" }}
      onChange={(campo, dato) => { alCambiar(campo, dato); setValue((antes) => ({ ...antes, [campo]: dato })); }} />;
  }
  render(<Formulario />);
  expect(screen.queryByRole("group", { name: /Ubicación del arte · cara B/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Centrado" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Con medidas" }));
  fireEvent.change(screen.getByLabelText(/distancia inferior/), { target: { value: "5,5" } });
  expect(alCambiar).toHaveBeenLastCalledWith("distancias_arte_cara_a", { inferior: "5.5" });
  expect(screen.getByText("A 5.5 cm del borde inferior, centrado a lo ancho.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.change(screen.getByLabelText(/distancia superior/), { target: { value: "35" } });
  expect(screen.getByRole("alert")).toHaveTextContent("suman 40.5 cm y el largo es de 35 cm");
  fireEvent.click(screen.getByRole("button", { name: "Centrado" }));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(alCambiar).toHaveBeenLastCalledWith("distancias_arte_cara_a", {});
});

it("ConfeccionOTFields conserva un tipo antiguo que no está en la lista", () => {
  render(<ConfeccionOTFields value={{ tipo_troquel: "Especial", tipo_sello: "fondo" } as ParametrosConfeccionOT} onChange={() => undefined} />);
  expect(screen.getByLabelText("Tipo")).toHaveValue("Especial");
  expect(screen.getByLabelText("Sello")).toHaveValue("fondo");
});
