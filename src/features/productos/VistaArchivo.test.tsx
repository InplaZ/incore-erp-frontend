import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, expect, it } from "vitest";

import { CampoArchivos } from "./VistaArchivo";

beforeAll(() => { URL.createObjectURL = () => "blob:x"; URL.revokeObjectURL = () => undefined; });

const imagen = (nombre: string, type = "image/png", bytes = 10) => new File([new Uint8Array(bytes)], nombre, { type, lastModified: 1 });
function Prueba() {
  const [archivos, setArchivos] = useState<File[]>([]);
  return <CampoArchivos etiqueta="Diseños" archivos={archivos} onCambio={setArchivos} />;
}
const elegir = (...files: File[]) => fireEvent.change(screen.getByLabelText("Diseños"), { target: { files } });
const nombres = () => screen.queryAllByRole("listitem").map((item) => item.textContent).filter((texto) => texto !== "Agregar otro");

it("agrega varios a la vez, suma otros después y quita uno", () => {
  render(<Prueba />);
  elegir(imagen("a.png"), imagen("b.pdf", "application/pdf"));
  elegir(imagen("c.webp", "image/webp"), imagen("a.png"));
  expect(nombres()).toEqual(["a.png", "b.pdf", "c.webp"]); // el repetido no se duplica
  fireEvent.click(screen.getByRole("button", { name: "Quitar b.pdf" }));
  expect(nombres()).toEqual(["a.png", "c.webp"]);
});

it("los válidos entran aunque otro falle, y dice cuál y por qué", () => {
  render(<Prueba />);
  elegir(imagen("a.png"), imagen("b.svg", "image/svg+xml"), imagen("c.png", "image/png", 1.6 * 1024 * 1024));
  expect(nombres()).toEqual(["a.png"]);
  expect(screen.getByRole("alert").textContent).toMatch(/«b.svg» no se admite.*«c.png» pesa 1,6 MB/);
});

it("admite hasta seis", () => {
  render(<Prueba />);
  elegir(...["1", "2", "3", "4", "5", "6", "7"].map((n) => imagen(`${n}.png`)));
  expect(nombres()).toHaveLength(6);
  expect(screen.queryByLabelText("Diseños")).toBeNull();
  expect(screen.getByRole("alert").textContent).toMatch(/hasta 6 archivos/);
});

it("la miniatura se amplía en la misma pestaña y Escape la cierra", () => {
  render(<Prueba />);
  elegir(imagen("a.png"), imagen("b.pdf", "application/pdf"));
  fireEvent.click(screen.getByRole("button", { name: "Ver a.png en grande" }));
  expect(screen.getByRole("dialog").querySelector("img")?.alt).toBe("a.png");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ver b.pdf en grande" }));
  expect(screen.getByRole("dialog").querySelector("iframe")?.title).toBe("b.pdf");
});
