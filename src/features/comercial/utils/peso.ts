/** Kilos y unidades de una línea. El precio siempre es por kg: importe = kilos × precio por kg. */

type Numero = string | number | null | undefined;
type TipoProducto = "bolsa" | "bobina";

export const esPorKg = (unidad?: string | null) => ["kg", "kilo", "kilos"].includes((unidad ?? "").trim().toLowerCase());

/** Kilos que se cobran: los pedidos si compra por kg; si no, el peso calculado de las unidades. */
export function kilosDeLinea(linea: { unidad_comercial?: string | null; cantidad: Numero; peso_kg?: Numero }) {
  return Number(esPorKg(linea.unidad_comercial) ? linea.cantidad : linea.peso_kg) || 0;
}

/** Total de kilos; undefined si a algún producto todavía le falta el peso. */
export const sumaKilos = (kilos: number[]) =>
  kilos.every((valor) => valor > 0) ? kilos.reduce((total, valor) => total + valor, 0) : undefined;

/** Unidades que salen de esos kilos; null si falta el peso de una unidad. */
export function unidadesASalir(kilos: Numero, pesoUnitario: Numero) {
  const total = Number(kilos), unidad = Number(pesoUnitario);
  return total > 0 && unidad > 0 ? Math.round(total / unidad) : null;
}

/** Redondeo hacia abajo a tres cifras: 172.058 → 172.000. El espesor varía, así que las unidades de un pedido por kilos son una referencia. */
export function redondearUnidades(unidades: number) {
  const escala = 10 ** Math.max(0, String(Math.trunc(unidades)).length - 3);
  return Math.floor(unidades / escala) * escala;
}

/** Pie de la tabla de productos. Las bolsas y los rollos se suman por separado; si a alguno le falta el dato, ese total no sale. */
export function totalesDeLineas(lineas: Array<{
  tipo: TipoProducto; unidad_comercial?: string | null; cantidad: Numero; peso_kg?: Numero;
  peso_unitario_kg?: Numero; precio_lista: Numero; descuento_porcentaje?: Numero;
}>) {
  const kilos = lineas.map(kilosDeLinea);
  const subtotales = lineas.map((linea, indice) => kilos[indice] * Number(linea.precio_lista || 0));
  const unidades = lineas.map((linea, indice) => esPorKg(linea.unidad_comercial)
    ? redondearUnidades(unidadesASalir(kilos[indice], linea.peso_unitario_kg) ?? 0) || null
    : ["unidad", "bobina"].includes(linea.unidad_comercial ?? "") ? Number(linea.cantidad) || null : null);
  const totalDe = (tipo: TipoProducto) => {
    const suyas = lineas.map((linea, indice) => ({ aproximada: esPorKg(linea.unidad_comercial), cantidad: unidades[indice], tipo: linea.tipo })).filter((linea) => linea.tipo === tipo);
    if (!suyas.length || suyas.some(({ cantidad }) => cantidad === null)) return [];
    const total = suyas.reduce((suma, { cantidad }) => suma + (cantidad ?? 0), 0);
    return [`${suyas.some(({ aproximada }) => aproximada) ? "≈ " : ""}${numero(total, 0)} ${nombreUnidades(tipo)}`];
  };
  return {
    kilos: sumaKilos(kilos),
    unidades: [...totalDe("bolsa"), ...totalDe("bobina")],
    conDescuento: lineas.some((linea) => Number(linea.descuento_porcentaje) > 0),
    subtotal: subtotales.reduce((total, valor) => total + valor, 0),
    importe: subtotales.reduce((total, valor, indice) => total + valor * (1 - Number(lineas[indice].descuento_porcentaje || 0) / 100), 0),
  };
}

/** Lo que paga el cliente por una bolsa o un rollo, con el descuento aplicado; 0 si falta el peso o el precio. */
export function precioPorUnidad(linea: { precio_lista: Numero; peso_unitario_kg?: Numero; descuento_porcentaje?: Numero }) {
  return Number(linea.precio_lista || 0) * Number(linea.peso_unitario_kg || 0) * (1 - Number(linea.descuento_porcentaje || 0) / 100);
}

/** Producción lee "venta por": debe decir lo mismo que la unidad pedida. */
export function ventaPorSegunUnidad(unidad: string, tipo: TipoProducto) {
  return esPorKg(unidad) ? "kilo" as const : tipo;
}

export const numero = (valor: Numero, decimales = 3) =>
  Number(valor ?? 0).toLocaleString("es-BO", { maximumFractionDigits: decimales });

export const dinero = (valor: number) =>
  valor.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const nombreUnidades = (tipo: TipoProducto) => (tipo === "bobina" ? "rollos" : "bolsas");

const UNIDADES: Record<string, [string, string]> = {
  unidad: ["unidad", "unidades"], bobina: ["rollo", "rollos"], fajo: ["fajo", "fajos"], metro: ["metro", "metros"],
};

/** Unidad con la que entra un producto a la oferta: kilos, o bolsas/rollos según lo que sea. */
export function unidadDelPedido(unidad: string | null | undefined, tipo: TipoProducto) {
  return esPorKg(unidad) ? "kg" as const : tipo === "bobina" ? "bobina" as const : "unidad" as const;
}

/** Opciones de «El cliente pide en». Una unidad antigua ya guardada se conserva como opción. */
export function opcionesPedido(tipo: TipoProducto, actual?: string | null) {
  const opciones: Array<[valor: string, etiqueta: string]> = [
    tipo === "bobina" ? ["bobina", "Rollos"] : ["unidad", "Bolsas"],
    ["kg", "Kilos"],
  ];
  if (actual && !opciones.some(([valor]) => valor === actual)) {
    const etiqueta = UNIDADES[actual]?.[1] ?? actual;
    opciones.push([actual, etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1)]);
  }
  return opciones;
}

/** "500 kg" o "500 unidades". */
export function cantidadConUnidad(cantidad: Numero, unidad?: string | null) {
  const clave = (unidad ?? "").trim().toLowerCase();
  const etiqueta = esPorKg(clave) ? "kg" : UNIDADES[clave]?.[Number(cantidad) === 1 ? 0 : 1] ?? clave;
  return `${numero(cantidad)} ${etiqueta}`.trim();
}
