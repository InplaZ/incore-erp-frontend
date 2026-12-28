import { describe, expect, it } from "vitest";

import { AppError } from "@/app/errors/app-error";

import { conTipo, erroresDe, esImagen, etapaActual, hoy, problemaDeArchivo } from "./reclamos.model";

const archivo = (nombre: string, bytes = 1) => {
  const nuevo = new File(["x"], nombre);
  Object.defineProperty(nuevo, "size", { value: bytes });
  return nuevo;
};

describe("reclamos.model", () => {
  it("ubica el reclamo en su recorrido, salvo si terminó sin completarlo", () => {
    expect(["registrado", "en_investigacion", "cerrado"].map((estado) => etapaActual(estado as "registrado"))).toEqual([0, 1, 4]);
    expect(etapaActual("anulado")).toBe(-1);
    expect(etapaActual("no_procede")).toBe(-1);
  });

  it("usa el día local y no el de Londres", () => {
    const noche = new Date(2026, 11, 28, 23, 30);
    expect(hoy(noche)).toBe("2026-12-28");
  });

  it("acepta fotos y PDF de hasta 10 MB", () => {
    expect(problemaDeArchivo(archivo("Sello.JPG", 10 * 1024 * 1024))).toBe("");
    expect(problemaDeArchivo(archivo("nota.pdf"))).toBe("");
    expect(problemaDeArchivo(archivo("video.mp4"))).toContain("no se admite");
    expect(problemaDeArchivo(archivo("grande.png", 10 * 1024 * 1024 + 1))).toContain("supera");
  });

  it("solo abre en el navegador los tipos que se aceptan", () => {
    expect(esImagen("a.webp")).toBe(true);
    expect(esImagen("a.pdf")).toBe(false);
    expect(conTipo(new Blob(["x"]), "a.pdf").type).toBe("application/pdf");
    expect(conTipo(new Blob(["x"]), "pagina.html").type).toBe("application/octet-stream");
  });

  it("separa los errores de cada campo del mensaje general", () => {
    const error = new AppError("UNKNOWN_ERROR", "x", { details: { pedido: ["No es de este cliente."], evidencias: { 0: ["Vacío"] } } });
    expect(erroresDe(error)).toEqual({ general: "Revisa los campos marcados.", campos: { pedido: "No es de este cliente.", evidencias: "Vacío" } });
    expect(erroresDe(new AppError("UNKNOWN_ERROR", "x", { details: { detail: "Ya se investigó." } }))).toEqual({ general: "Ya se investigó.", campos: {} });
    expect(erroresDe(new AppError("FORBIDDEN", "Sin permiso", { details: { detail: "Solo la ejecutiva…" } })).general).toBe("Sin permiso");
    expect(erroresDe(undefined).general).toContain("No se pudo guardar");
  });
});
