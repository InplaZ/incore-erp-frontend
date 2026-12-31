import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/utils";
import { kilosDeLinea, ventaPorSegunUnidad } from "../../utils/peso";
import { MOTIVO_PRECIO, type usePrecioCotizador } from "../../utils/precioCotizador";
import { precioDelPedido, type DatosPedido } from "./CamposPedido";
import CostosCotizador from "./CostosCotizador";
import { textoImpresion } from "./FilaProducto";
import LineaCarrito from "./LineaCarrito";

/** El producto que se está agregando a una oferta ya guardada: se llena en la tabla, igual que al prepararla, y se guarda aparte. */
export default function ProductoPorAgregar({ posicion, producto, pedido, peso, cotizador, sinFactura, imagen, guardando, error, onCambio, onGuardar, onDescartar, children }: {
  posicion: number;
  producto: { nombre: string; codigo: string; tipo: "bolsa" | "bobina"; especificacion: Record<string, unknown> };
  pedido: DatosPedido;
  peso: { peso_total_kg?: string | null; peso_unitario_kg?: string | null } | null;
  cotizador: Pick<ReturnType<typeof usePrecioCotizador>, "calcular" | "margenes" | "manoObra" | "costosIndirectos">;
  /** Este no lleva factura y otros de la oferta sí. */
  sinFactura: boolean;
  imagen?: ComponentProps<typeof LineaCarrito>["imagen"];
  guardando: boolean;
  error: string;
  onCambio: (cambios: Partial<DatosPedido>) => void;
  onGuardar: () => void;
  onDescartar: () => void;
  /** Calcula el peso. */
  children: ReactNode;
}) {
  const calculado = cotizador.calcular(producto.especificacion, pedido);
  const linea = {
    ...pedido, nombre: producto.nombre, codigo: producto.codigo, tipo_producto: producto.tipo,
    precio_lista: precioDelPedido(pedido, calculado),
    venta_por: ventaPorSegunUnidad(pedido.unidad_comercial, producto.tipo),
    peso_kg: peso?.peso_total_kg, peso_unitario_kg: peso?.peso_unitario_kg,
  };
  const importe = kilosDeLinea(linea) * Number(linea.precio_lista || 0) * (1 - Number(pedido.descuento_porcentaje || 0) / 100);
  const color = String(producto.especificacion.color_bolsa ?? "");
  const sinMaterial = calculado.motivo === "material" && `${MOTIVO_PRECIO.material}${color ? ` Revisa el color «${color}» en Productos.` : ""}`;
  return <LineaCarrito
    posicion={posicion} linea={linea} margenes={cotizador.margenes} importe={importe}
    aviso={sinMaterial || MOTIVO_PRECIO[calculado.motivo]} sinFactura={sinFactura}
    bloqueada={guardando} ocupada={guardando} reciente
    imagen={imagen} tituloImagen="Diseño cargado"
    precio={<>
      {sinMaterial && <p className="text-xs font-medium text-amber-800">{sinMaterial}</p>}
      <CostosCotizador valor={pedido} margenes={cotizador.margenes} faltaMargen={!pedido.cotizador_margen_id} manoObra={cotizador.manoObra} costosIndirectos={cotizador.costosIndirectos} costo={calculado.costo} desglose={calculado.desglose} impresion={textoImpresion(producto.especificacion)} descuento={pedido.descuento_porcentaje} bloqueada={guardando} onCambio={onCambio} />
    </>}
    nota={<div className="flex flex-wrap items-center justify-end gap-2 border-t border-blue-200 bg-blue-50 px-3 py-2 text-xs">
      <p role={error ? "alert" : undefined} className={cn("mr-auto", error ? "font-medium text-rose-700" : "text-blue-900")}>{error || "Todavía no está guardado en la oferta."}</p>
      <button type="button" disabled={guardando} onClick={onDescartar} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Descartar</button>
      <button type="button" disabled={guardando || !(importe > 0)} onClick={onGuardar} className="rounded-md bg-sidebar px-3 py-1.5 font-semibold text-white hover:bg-sidebar-hover disabled:opacity-50">{guardando ? "Guardando…" : "Guardar producto"}</button>
    </div>}
    onCambio={onCambio} onQuitar={onDescartar}
  >{children}</LineaCarrito>;
}
