import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { useEstadoRegreso, useRegreso } from "./regreso";

function Origen() {
  const { pathname, search } = useLocation();
  return <><p>{pathname + search}</p><Link to="/oferta" state={useEstadoRegreso()}>Abrir</Link></>;
}
function Oferta() {
  const navigate = useNavigate();
  const { regreso, estado } = useRegreso();
  const [, setParams] = useSearchParams();
  return <>
    <button onClick={() => setParams({ tab: "condiciones" }, { replace: true, state: estado })}>Pestaña</button>
    <button onClick={() => navigate(regreso.ruta)}>{regreso.nombre}</button>
  </>;
}
const abrir = (desde: string) => {
  render(<MemoryRouter initialEntries={[desde]}><Routes><Route path="/oferta" element={<Oferta />} /><Route path="*" element={<Origen />} /></Routes></MemoryRouter>);
  fireEvent.click(screen.getByText("Abrir"));
  fireEvent.click(screen.getByText("Pestaña"));
};

describe("salir de una oferta", () => {
  afterEach(cleanup);
  it("vuelve a Mi agenda, a la misma pestaña, aunque se haya recorrido la oferta", () => {
    abrir("/agenda?ver=proximas");
    fireEvent.click(screen.getByText("Mi agenda"));
    expect(screen.getByText("/agenda?ver=proximas")).toBeTruthy();
  });
  it("desde otra pantalla sigue yendo a Ofertas comerciales", () => {
    abrir("/requerimientoListPage");
    fireEvent.click(screen.getByText("Ofertas comerciales"));
    expect(screen.getByText("/requerimientoListPage")).toBeTruthy();
  });
});
