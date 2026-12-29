import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { CriterioViabilidad, EvaluarViabilidadResponse, ResultadoMaquinaViabilidad } from "@/features/viabilidad/viabilidad.types";

import ViabilidadPreviaPanel from "./ViabilidadPreviaPanel";
import { resumirProceso } from "./viabilidadPrevia.model";

const ok = (criterio: string): CriterioViabilidad => ({ criterio, cumple: true, estado: "evaluado" });
const falta = (criterio: string, pedido: unknown = null): CriterioViabilidad => ({ criterio, cumple: null, estado: "pendiente", valor_solicitado: pedido });
const falla = (criterio: string, min: number, max: number): CriterioViabilidad => ({ criterio, cumple: false, valor_solicitado: 1, valor_capacidad: { min, max } });
let id = 0;
const maquina = (equipo: string, criterios: CriterioViabilidad[], extra: Partial<ResultadoMaquinaViabilidad> = {}): ResultadoMaquinaViabilidad => {
  const cumple = criterios.some((c) => c.cumple === false) ? false : criterios.some((c) => c.cumple === null) ? null : true;
  return {
    equipo, maquinaria_id: ++id, criterios, cumple, disponibilidad: "operativo",
    resultado: cumple ? "viable" : cumple === null ? "pendiente" : "no_viable", ...extra,
  };
};
const proceso = (maquinas: ResultadoMaquinaViabilidad[], sin_material: string[] = []) => ({ viable: false, resultados_evaluacion: maquinas, sin_material });

describe("resumirProceso", () => {
  it("con solo el micraje dice cuántas quedan, qué falta y por qué salió cada una", () => {
    const r = resumirProceso(proceso([
      maquina("La Grande", [falla("micronaje", 40, 250), falta("ancho")]),
      maquina("Naranja", [ok("micronaje"), falta("ancho")]),
    ], ["PP"]));
    expect(r.titulo).toBe("Hasta ahora queda 1 de 3 máquinas.");
    expect(r.falta).toEqual(["ancho"]);
    expect(r.maquinas).toEqual([
      { nombre: "Naranja", estado: "candidata", nota: "" },
      { nombre: "La Grande", estado: "descartada", nota: "trabaja de 40 a 250 micras" },
      { nombre: "PP", estado: "descartada", nota: "no trabaja ese material" },
    ]);
  });

  it("no repite el ancho cuando falla el de la bobina y el del producto", () => {
    const r = resumirProceso(proceso([maquina("Verde", [falla("ancho_bobina", 20, 60), falla("ancho_producto", 20, 60)])]));
    expect(r.maquinas[0].nota).toBe("ancho de 20 a 60 cm");
    expect(r.titulo).toBe("Ninguna máquina puede hacerlo.");
  });

  it("distingue un límite sin registrar de un dato sin ingresar", () => {
    const r = resumirProceso(proceso([maquina("PP", [falta("fuelle", [5])])]));
    expect(r.falta).toEqual([]);
    expect(r.maquinas[0].nota).toBe("sin límite de fuelle registrado");
  });

  it("no cuenta la Troqueladora como alternativa y avisa que completa el troquel", () => {
    const r = resumirProceso(proceso([
      maquina("Troqueladora", [ok("tipo_troquel")], { es_troqueladora: true }),
      maquina("Verde", [ok("tipo_troquel")], { maquina_complementaria: "Troqueladora" }),
    ]));
    expect(r.titulo).toBe("1 de 1 máquina puede hacerlo.");
    expect(r.maquinas.map((m) => m.nota)).toEqual(["completa el troquel", "con troquel en Troqueladora"]);
  });

  it("explica cuando la única que sirve está en mantenimiento", () => {
    const r = resumirProceso(proceso([maquina("Naranja", [ok("ancho")], { disponibilidad: "mantenimiento" })]));
    expect(r.aptas).toBe(0);
    expect(r.titulo).toBe("Las máquinas que podrían hacerlo no están operativas.");
  });
});

describe("ViabilidadPreviaPanel", () => {
  it("muestra las máquinas del área a la vista", () => {
    const resultado = {
      exito: true, evaluacion_viabilidad: null, ruta: ["extrusion"], descripcion_ruta: "", viable_global: false,
      estado_global: "pendiente", procesos_viables: [], procesos_no_viables: [], procesos_pendientes: ["extrusion"],
      resultados_por_proceso: { extrusion: { ...proceso([maquina("Naranja", [falta("ancho")])]), estado: "pendiente" } },
    } as EvaluarViabilidadResponse;
    render(<ViabilidadPreviaPanel resultado={resultado} cargando={false} error={null} />);
    expect(screen.getByText("Naranja")).toBeInTheDocument();
    expect(screen.getByText("Falta: ancho.")).toBeInTheDocument();
  });
});
