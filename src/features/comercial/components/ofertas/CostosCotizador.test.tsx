import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import CostosCotizador from "./CostosCotizador";
import { ResumenOferta } from "./ParaTodos";

const costo = { material: 26.24, impresion: 0, manoObra: 6.15, indirectos: 1.39, costoBase: 33.78 };
const desglose = { ...costo, margen: { porcentaje: 25, monto: 8.445 }, factura: 6.756, porcentajeFactura: 16, precio: 48.981 };

it("en una oferta enviada muestra lo registrado sin nada que editar", () => {
  render(<><CostosCotizador soloLectura valor={{ cotizador_margen_id: "1", cotizador_factura: true, cotizador_mano_obra_kg: "7.0000" }} margenes={[{ id: 1, nombre: "Mayorista", porcentaje: "25.00", activo: true }]} faltaMargen={false} manoObra="6.15" costosIndirectos="1.39" costo={costo} desglose={desglose} />
    <ResumenOferta con={1} de={1} factura={839.1} porcentajeFactura={16} totales={{ subtotal: 6083.44, importe: 6083.44 }} /></>);
  for (const rol of ["checkbox", "combobox", "spinbutton"]) expect(screen.queryByRole(rol)).toBeNull();
  expect(screen.getByText("Margen: Mayorista · 25%")).toBeInTheDocument();
  expect(screen.getByText("7,00")).toBeInTheDocument();
  expect(screen.getByText("48,98")).toBeInTheDocument();
  expect(screen.getByText("Oferta con factura")).toBeInTheDocument();
});
