import { useState } from "react";

import { CATEGORIA } from "@/app/config/categorias";
import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";
import { numero } from "@/features/comercial/utils/peso";
import { cn } from "@/utils";

import { useCambiarPrecio, useRegistrarSoloUna } from "../cotizador.hooks";
import type { TipoPrecio } from "../cotizador.types";
import { CampoNumero } from "./campos";

export interface PrecioEditable {
  tipo: TipoPrecio;
  id: number;
  nombre: string;
  /** El que vale para todas. */
  valor: string;
  /** Con qué número se abre la casilla, si no es el actual. */
  propuesto?: string;
  esFactor?: boolean;
  /** Solo mano de obra y costos indirectos se pueden cambiar en una cotización. */
  soloAqui?: "mano_obra" | "costos_indirectos";
}

/** Bolivia escribe la coma; el sistema guarda el punto. */
const aTexto = (valor: string) => String(Number(valor)).replace(".", ",");

export default function CambiarPrecioModal({ precio, onSoloAqui, onParaTodas, onClose }: {
  precio: PrecioEditable;
  /** Recibe el valor que se usa solo en esta cotización. */
  onSoloAqui?: (codigo: "mano_obra" | "costos_indirectos", valor: string) => void;
  onParaTodas?: (precio: PrecioEditable) => void;
  onClose: () => void;
}) {
  const [valor, setValor] = useState(aTexto(precio.propuesto ?? precio.valor));
  const [error, setError] = useState("");
  const cambiar = useCambiarPrecio();
  const registrar = useRegistrarSoloUna();
  const guardando = cambiar.isPending || registrar.isPending;
  const soloAqui = onSoloAqui ? precio.soloAqui : undefined;

  const guardar = async (alcance: "una" | "todas") => {
    const limpio = valor.trim().replace(",", ".");
    const decimales = precio.tipo === "parametro" ? 4 : 2;
    if (!/^\d+(\.\d+)?$/.test(limpio) || Number(limpio) <= 0) return setError("Escribe un número mayor que cero.");
    if ((limpio.split(".")[1] ?? "").length > decimales) return setError(`Usa hasta ${decimales} decimales.`);
    if (precio.esFactor && Number(limpio) < 1) return setError("El factor no puede ser menor que 1: con factura el precio bajaría.");
    try {
      if (alcance === "una" && soloAqui) {
        await registrar.mutateAsync({ codigo: soloAqui, valor: limpio });
        onSoloAqui?.(soloAqui, limpio);
      } else {
        if (Number(limpio) !== Number(precio.valor)) await cambiar.mutateAsync({ tipo: precio.tipo, id: precio.id, valor: limpio });
        onParaTodas?.(precio);
      }
      onClose();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : "No se pudo guardar el precio. Intenta otra vez.");
    }
  };

  const BOTON = "min-h-11 w-full rounded-lg px-4 text-sm font-semibold disabled:opacity-50";
  return (
    <VentanaActividad
      titulo={`Cambiar ${precio.nombre}`}
      descripcion={`Hoy vale ${numero(precio.valor, 4)}${precio.esFactor ? "" : " Bs por kilo"} para todas las cotizaciones.`}
      guardando={guardando} error={error} onClose={onClose} onSubmit={() => void guardar(soloAqui ? "una" : "todas")}
    >
      <div className={cn(CATEGORIA.comercial, "space-y-4")}>
        <CampoNumero etiqueta="Valor nuevo" valor={valor} onCambio={(nuevo) => { setValor(nuevo); setError(""); }} autoFocus />
        <div className="space-y-2">
          {soloAqui && <button type="submit" disabled={guardando} className={cn(BOTON, "bg-primary text-primary-foreground")}>Solo para esta cotización</button>}
          <button
            type={soloAqui ? "button" : "submit"} disabled={guardando} onClick={soloAqui ? () => void guardar("todas") : undefined}
            className={cn(BOTON, soloAqui ? "border border-border text-foreground hover:bg-muted" : "bg-primary text-primary-foreground")}
          >Para todas desde hoy</button>
        </div>
        <p className="text-sm text-muted-foreground">
          {soloAqui
            ? "Queda registrado de las dos formas. Solo «para todas» entra al promedio del mes."
            : "También cambia el precio en Ofertas comerciales y en Productos. Las ofertas ya guardadas no cambian."}
        </p>
      </div>
    </VentanaActividad>
  );
}
