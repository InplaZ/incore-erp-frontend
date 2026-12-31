import type { ComponentProps } from "react";
import { dinero, kilosDeLinea, ventaPorSegunUnidad } from "../../utils/peso";
import type { CambiosLinea, lineaConCambios } from "../../utils/borradorOferta";
import { MOTIVO_PRECIO, type usePrecioCotizador } from "../../utils/precioCotizador";
import CostosCotizador from "./CostosCotizador";
import { textoImpresion } from "./FilaProducto";
import LineaCarrito from "./LineaCarrito";

type Fila = ComponentProps<typeof LineaCarrito>;

/** Un producto de una oferta guardada que todavía no se envió: se edita en la tabla, con las mismas piezas que al prepararla. */
export default function ProductoEnBorrador({ nombre, codigo, tipo, linea, pesoUnitario, especificacion, facturaGuardada, cotizador, guardando, onCambio, ...fila }: {
  nombre: string;
  codigo: string;
  tipo: "bolsa" | "bobina";
  linea: ReturnType<typeof lineaConCambios>;
  pesoUnitario?: string | null;
  especificacion?: Record<string, unknown> | null;
  /** null: la oferta es anterior y no guardó si el precio llevaba factura. */
  facturaGuardada?: boolean | null;
  cotizador: Pick<ReturnType<typeof usePrecioCotizador>, "margenes" | "manoObra" | "costosIndirectos"> & { materialesQuery: { isLoading: boolean; isError: boolean } };
  guardando: boolean;
  onCambio: (cambios: CambiosLinea) => void;
} & Pick<Fila, "posicion" | "sinFactura" | "reciente" | "imagen" | "tituloImagen" | "nota" | "notas" | "onQuitar" | "onEditar" | "tituloEditar">) {
  const { pedido, calculado, precioDeHoy } = linea;
  const datos = {
    ...pedido, nombre, codigo, tipo_producto: tipo,
    venta_por: ventaPorSegunUnidad(pedido.unidad_comercial, tipo),
    peso_kg: linea.peso_kg, peso_unitario_kg: pesoUnitario,
  };
  const tienePrecio = Number(pedido.precio_lista) > 0;
  const importe = kilosDeLinea(datos) * Number(pedido.precio_lista || 0) * (1 - Number(pedido.descuento_porcentaje || 0) / 100);
  const { isLoading, isError } = cotizador.materialesQuery;
  const aviso = isLoading ? "Cargando los costos…" : isError ? "No se pudieron cargar los costos del Cotizador. Recarga la página." : calculado.motivo === "margen" && tienePrecio ? "" : MOTIVO_PRECIO[calculado.motivo];
  return <LineaCarrito
    {...fila} linea={datos} margenes={cotizador.margenes} importe={importe} aviso={aviso} bloqueada={guardando} ocupada={guardando}
    precio={<>
      <CostosCotizador
        valor={pedido} margenes={cotizador.margenes} faltaMargen={!pedido.cotizador_margen_id && !tienePrecio} sinMargen={tienePrecio ? "Mantener el precio guardado" : undefined}
        manoObra={cotizador.manoObra} costosIndirectos={cotizador.costosIndirectos} costo={calculado.costo} desglose={calculado.desglose}
        impresion={especificacion ? textoImpresion(especificacion) : undefined} descuento={pedido.descuento_porcentaje} bloqueada={guardando} onCambio={onCambio}
      />
      {aviso && <p className="text-xs font-medium text-amber-800">{aviso}</p>}
      {facturaGuardada === null && !pedido.cotizador_margen_id && <p className="text-xs font-medium text-amber-800">Esta oferta no guardó el margen ni si llevaba factura. Se mantiene su precio; si eliges un margen, confirma también la factura.</p>}
      {precioDeHoy !== null && <p className="text-xs text-slate-700">Se mantiene el precio guardado, Bs {dinero(Number(pedido.precio_lista))} por kg. Con los costos de hoy sería Bs {dinero(precioDeHoy)}. <button type="button" disabled={guardando} onClick={() => onCambio({ recalcular: true })} className="font-semibold text-blue-700 hover:underline">Usar el de hoy</button></p>}
    </>}
    onCambio={({ cantidad, unidad_comercial, descuento_porcentaje }) => onCambio({
      ...(cantidad !== undefined && { cantidad }), ...(unidad_comercial !== undefined && { unidad_comercial }), ...(descuento_porcentaje !== undefined && { descuento_porcentaje }),
    })}
  />;
}
