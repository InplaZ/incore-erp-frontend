import { useState } from "react";

const limitar = (valor: number, maximo: number) => Math.min(Math.max(valor || 0, 0), maximo);
const texto = (valor: number, decimales: number) => String(Number(valor.toFixed(decimales)));

/** El % que equivale a rebajar ese monto. Lleva ocho decimales para que los Bs salgan exactos. */
export const porcentajeDeMonto = (monto: number, subtotal: number) =>
  subtotal > 0 ? texto(limitar(monto, subtotal) / subtotal * 100, 8) : "0";

/** Un mismo descuento en dos casillas, % y Bs: al escribir una se calcula la otra. Solo se guarda el %. */
export function useDescuento({ porcentaje, subtotal, onCambio }: {
  porcentaje: string;
  /** Importe antes del descuento; sin él todavía no se puede descontar en Bs. */
  subtotal: number;
  onCambio: (porcentaje: string) => void;
}) {
  // Mientras se escribe se respeta lo tecleado; al salir se muestra redondeado.
  const [escrito, setEscrito] = useState<{ campo: "porcentaje" | "monto"; valor: string } | null>(null);
  const casilla = (campo: "porcentaje" | "monto", calculado: string, convertir: (valor: number) => string) => ({
    type: "number", min: "0", step: "0.01",
    value: escrito?.campo === campo ? escrito.valor : calculado,
    onChange: (event: { target: { value: string } }) => {
      setEscrito({ campo, valor: event.target.value });
      onCambio(convertir(Number(event.target.value)));
    },
    onBlur: () => setEscrito(null),
  });
  return {
    casillaPorcentaje: casilla("porcentaje", texto(Number(porcentaje || 0), 2), (valor) => texto(limitar(valor, 100), 8)),
    casillaMonto: casilla("monto", texto(subtotal * Number(porcentaje || 0) / 100, 2), (valor) => porcentajeDeMonto(valor, subtotal)),
  };
}
