import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ParametrosExtrusionOT } from "../ordenes-trabajo-api";
import { ExtrusionOTFields } from "./ParametrosOTFields";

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

  it("cambia los fuelles superior e inferior", () => {
    abrir({ fuelle_superior: "2.00", fuelle_inferior: "3.00" });
    escribir(/Fuelle superior/, "4");
    expect(actual).toMatchObject({ fuelle_superior: 4, fuelle_inferior: "3.00", ancho_extrusion: "27.00" });
  });
});
