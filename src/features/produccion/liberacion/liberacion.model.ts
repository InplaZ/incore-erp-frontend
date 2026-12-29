import { kgTexto, normalizar } from "../programacion/programacion.model";
import type { EstadoHomologacion, FaltaParaOficial, LiberacionListado, OrdenLiberacion } from "./liberacion.types";

/** «a, b y c». */
export const lista = (textos: string[]) =>
  textos.length > 1 ? `${textos.slice(0, -1).join(", ")} y ${textos[textos.length - 1]}` : textos[0] ?? "";

export type Filtro = "pendientes" | "rechazado" | "homologado";

export const FILTROS: Array<{ filtro: Filtro; label: string }> = [
  { filtro: "pendientes", label: "Pendientes" },
  { filtro: "rechazado", label: "Rechazados" },
  { filtro: "homologado", label: "Homologados" },
];

export const ESTADOS: Record<EstadoHomologacion, { label: string; tono: string }> = {
  pendiente: { label: "Por homologar", tono: "pendiente" },
  rechazado: { label: "Homologación rechazada", tono: "rechazado" },
  homologado: { label: "Homologado", tono: "finalizado" },
};

/** Un producto con todas sus órdenes: el número de homologación es uno solo para todas. */
export interface ProductoPorHomologar {
  clave: string;
  nombre: string;
  estado: EstadoHomologacion;
  homologacion: OrdenLiberacion["homologacion"];
  /** De la entrega más próxima a la más lejana. */
  ordenes: OrdenLiberacion[];
}

export function rolLiberacion(d: LiberacionListado | undefined) {
  return d?.puede_homologar ? "Almacenes" : "Consulta";
}

export const entregaDe = (o: OrdenLiberacion) => o.pedido?.fecha_entrega?.slice(0, 10) ?? "";

/** Primero lo que se entrega antes; lo que no tiene fecha, al final. */
export function agrupar(ordenes: OrdenLiberacion[]): ProductoPorHomologar[] {
  const porEntrega = [...ordenes].sort((a, b) =>
    (entregaDe(a) || "9999").localeCompare(entregaDe(b) || "9999") || a.orden_produccion.id - b.orden_produccion.id);
  const productos = new Map<string, ProductoPorHomologar>();
  for (const o of porEntrega) {
    // Sin producto de catálogo no hay nada que compartir: cada orden queda sola.
    const clave = o.homologacion ? `p${o.homologacion.producto.id}` : `o${o.orden_produccion.id}`;
    const producto = productos.get(clave);
    if (producto) producto.ordenes.push(o);
    else {
      productos.set(clave, {
        clave,
        nombre: o.homologacion?.producto.nombre ?? o.producto?.nombre ?? "Producto",
        estado: o.homologacion?.estado ?? "pendiente",
        homologacion: o.homologacion,
        ordenes: [o],
      });
    }
  }
  return [...productos.values()];
}

export const enFiltro = (p: ProductoPorHomologar, filtro: Filtro) =>
  filtro === "pendientes" ? p.estado !== "homologado" : p.estado === filtro;

export function filtrarProductos(productos: ProductoPorHomologar[], filtro: Filtro, busqueda: string) {
  const q = normalizar(busqueda.trim());
  return productos.filter(p => enFiltro(p, filtro) && normalizar([
    p.nombre, p.homologacion?.producto.codigo, p.homologacion?.numero,
    ...p.ordenes.flatMap(o => [o.orden_produccion.numero, o.pedido?.numero, o.pedido?.cliente, o.lote]),
  ].filter(Boolean).join(" ")).includes(q));
}

export const sinRepetir = (textos: Array<string | null | undefined>) => [...new Set(textos.filter((t): t is string => Boolean(t)))];

/** Qué le falta al pedido además de homologar `producto`; vacío si no falta nada más. */
export function loQueFalta(falta: FaltaParaOficial, producto: number | null) {
  const homologar = falta.homologar.filter(h => h.producto === null || h.producto !== producto).map(h => h.nombre);
  return lista([
    ...(homologar.length ? [`homologar ${lista(homologar)}`] : []),
    ...(falta.aprobar.length ? [`que la ejecutiva apruebe ${lista(falta.aprobar)}`] : []),
    ...(falta.sin_orden.length ? [`poner en una orden de trabajo todo lo pedido de ${lista(falta.sin_orden)}`] : []),
  ]);
}

/** Cómo queda el pedido de una orden al homologar su producto. */
export function avisoPedido(o: OrdenLiberacion): { texto: string; tono: "listo" | "falta" | "pasa" } {
  const pedido = o.pedido?.numero ?? "El pedido";
  const homologado = o.homologacion?.estado === "homologado";
  if (o.falta_para_oficial.oficial) return { texto: `${pedido} ya es Oficial.`, tono: "listo" };
  const falta = loQueFalta(o.falta_para_oficial, o.homologacion?.producto.id ?? null);
  if (falta) {
    return { texto: homologado ? `${pedido} todavía no es Oficial: falta ${falta}.` : `Para que ${pedido} sea Oficial también falta ${falta}.`, tono: "falta" };
  }
  return { texto: `Al homologar, ${pedido} pasa a Oficial.`, tono: "pasa" };
}

export const avisoOficiales = (pedidos: string[]) =>
  pedidos.length ? ` ${lista(pedidos)} ${pedidos.length > 1 ? "ya son Oficiales" : "ya es Oficial"}.` : "";

/** «sin_pestana» → «Sin pestaña», «60.00» → «60». */
export function textoFicha(valor: string) {
  if (/^\d+(\.\d+)?$/.test(valor)) return kgTexto(valor);
  const texto = valor.replace(/_/g, " ").replace("pestana", "pestaña").replace("rinonera", "riñonera");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const medidaTexto = (medida: string) => medida.split("×").map(m => textoFicha(m.trim())).join(" × ");

export function fichaDe(o: OrdenLiberacion) {
  return [
    { campo: "Medida", valor: medidaTexto(o.producto?.medida ?? "") },
    { campo: "Material", valor: (o.producto?.material ?? "").toUpperCase() },
    ...o.ficha.map(f => ({ campo: f.campo, valor: textoFicha(f.valor) })),
  ].filter(f => f.valor);
}
