import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, NavLink, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import AvisoSinGuardar from "./AvisoSinGuardar";

const salir = vi.fn();
function Pantalla({ activo }: { activo: boolean }) {
  const [destino, setDestino] = useState<string | null>(null);
  return (
    <>
      <NavLink to="/clientes"><span>Clientes</span></NavLink>
      <p>Estoy en {useLocation().pathname}</p>
      <AvisoSinGuardar activo={activo} destino={destino} onDestino={setDestino} onSalir={salir} />
    </>
  );
}
const abrir = (activo: boolean) => render(<MemoryRouter initialEntries={["/oferta"]}><Pantalla activo={activo} /></MemoryRouter>);
afterEach(() => { cleanup(); salir.mockReset(); });

it("con cambios, un enlace del menú pregunta antes de salir", () => {
  abrir(true);
  fireEvent.click(screen.getByText("Clientes"));
  expect(screen.getByRole("alertdialog", { name: "Esta oferta no se guardó" })).toBeTruthy();
  expect(screen.getByText("Estoy en /oferta")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Seguir con la oferta" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(screen.getByText("Clientes"));
  fireEvent.click(screen.getByRole("button", { name: "Salir sin guardar" }));
  expect(salir).toHaveBeenCalledWith("/clientes");
});

it("sin cambios se sale normalmente", () => {
  abrir(false);
  fireEvent.click(screen.getByText("Clientes"));
  expect(screen.getByText("Estoy en /clientes")).toBeTruthy();
});

it("también avisa al recargar la página", () => {
  abrir(true);
  const recargar = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(recargar);
  expect(recargar.defaultPrevented).toBe(true);
});
