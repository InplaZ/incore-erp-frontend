import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useState } from "react";
import { ListaProductos } from "./FilaProducto";
import ProductoEnBorrador from "./ProductoEnBorrador";
import { lineaConCambios, type CambiosLinea } from "../../utils/borradorOferta";
import { calcularPrecioKg } from "../../utils/precioCotizador";

const tablas = {
  materiales: [{ id: 9, nombre: "ROJO", categoria: "COLOR", tipo_material: "PEBD", costo_por_kg: "26.24", activo: true }],
  tarifas: [], margenes: [{ id: 1, nombre: "Mayorista", porcentaje: "25", activo: true }],
  parametros: [{ codigo: "mano_obra", valor: "6.15" }, { codigo: "costos_indirectos", valor: "1.39" }, { codigo: "factor_factura", valor: "1.16" }],
} as never;
const guardada = { cantidad: "5000.00", unidad_comercial: "unidad", precio_lista: "48.981000", descuento_porcentaje: "0", peso_kg: "124.2", peso_unitario_kg: "0.02484", con_factura: true, margen: 1, mano_obra_kg: "6.1500", costos_indirectos_kg: "1.3900" };
const espec = { material: "PEBD", color_bolsa: "ROJO", impresion: false };
const onEditar = vi.fn();

function Borrador({ inicial = guardada as Parameters<typeof lineaConCambios>[0] }) {
  const [cambios, setCambios] = useState<CambiosLinea>({});
  const linea = lineaConCambios(inicial, cambios, (costos) => calcularPrecioKg(espec, costos, tablas));
  return <><ListaProductos totales={{ unidades: [], kilos: 0, subtotal: 0, importe: 0, conDescuento: false }}><ProductoEnBorrador
    posicion={1} nombre="Bolsa roja" codigo="123471" tipo="bolsa" linea={linea} pesoUnitario="0.02484" especificacion={espec} facturaGuardada={inicial.con_factura}
    cotizador={{ margenes: [{ id: 1, nombre: "Mayorista", porcentaje: "25", activo: true }] as never, manoObra: "6.15", costosIndirectos: "1.39", materialesQuery: { isLoading: false, isError: false } }}
    sinFactura={false} guardando={false} reciente={false} onCambio={(nuevos) => setCambios((actual) => ({ ...actual, ...nuevos }))} onQuitar={() => {}} onEditar={onEditar} tituloEditar="Editar medidas de"
  /></ListaProductos><output>{linea.cambiada ? "por guardar" : "guardado"}</output></>;
}

it("conserva el margen y se edita en la fila, sin ventana", () => {
  render(<Borrador />);
  expect(screen.getByText("Margen 25%")).toBeInTheDocument();
  expect(screen.getByText("6.083,44")).toBeInTheDocument();
  expect(screen.getByRole("status", { hidden: true })).toHaveTextContent("guardado");
  fireEvent.change(screen.getByLabelText("Cantidad de Bolsa roja"), { target: { value: "6000" } });
  expect(screen.getByText("7.300,13")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Precio y costos"));
  fireEvent.click(screen.getByRole("checkbox", { name: /Incluir factura/ }));
  expect(screen.getByText("6.293,21")).toBeInTheDocument();
  expect(screen.getByText("por guardar")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Editar medidas de Bolsa roja" }));
  expect(onEditar).toHaveBeenCalledOnce();
});

it("una oferta anterior mantiene su precio y lo explica", () => {
  render(<Borrador inicial={{ ...guardada, margen: null, con_factura: null, precio_lista: "50" }} />);
  expect(screen.getByText("6.210,00")).toBeInTheDocument();
  expect(screen.getByText(/no guardó el margen/)).toBeInTheDocument();
});

it("si cambiaron los costos avisa y deja usar el precio de hoy", () => {
  render(<Borrador inicial={{ ...guardada, precio_lista: "45" }} />);
  expect(screen.getByText("5.589,00")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Usar el de hoy"));
  expect(screen.getByText("6.083,44")).toBeInTheDocument();
});
