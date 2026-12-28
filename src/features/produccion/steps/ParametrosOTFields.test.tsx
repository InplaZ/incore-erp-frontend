import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ParametrosConfeccionOT, ParametrosExtrusionOT, ParametrosFlexografiaOT } from "../ordenes-trabajo-api";
import { ConfeccionOTFields, ExtrusionOTFields, FlexografiaOTFields } from "./ParametrosOTFields";

let actual: Record<string, unknown>;

function Formulario({ inicial }: { inicial: object }) {
  const [value, setValue] = useState({
    ancho_desdoblado: "40.00", ancho_extrusion: "27.00", fuelle: true,
    fuelle_izquierdo: "5.00", fuelle_derecho: "8.00", fuelle_superior: null, fuelle_inferior: null,
    ...inicial,
  } as ParametrosExtrusionOT);
  actual = value as unknown as Record<string, unknown>;
  return (
    <ExtrusionOTFields
      value={value}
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

it("ConfeccionOTFields conserva un tipo antiguo que no está en la lista", () => {
  render(<ConfeccionOTFields value={{ tipo_troquel: "Especial", tipo_sello: "fondo" } as ParametrosConfeccionOT} onChange={() => undefined} />);
  expect(screen.getByLabelText("Tipo")).toHaveValue("Especial");
  expect(screen.getByLabelText("Sello")).toHaveValue("fondo");
});
