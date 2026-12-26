import type { ProductoBusquedaResultado } from "@/features/comercial/comercial.types";
import type { MaterialCotizador } from "@/features/cotizador/cotizador.types";

import type { PrecioProducto, ProductoComercialDetalle } from "./productos.types";

/** Opciones que se registran en un producto; el catálogo ofrece las mismas para filtrar. */
export const TROQUELES = [
  { value: "plana", label: "Plana" },
  { value: "camiseta", label: "Camiseta" },
  { value: "boutique", label: "Boutique" },
  { value: "asa", label: "Con asa" },
  { value: "boutique_reforzada", label: "Boutique reforzada" },
  { value: "solapa", label: "Solapa" },
  { value: "adhesiva", label: "Cinta adhesiva" },
  { value: "cierre_facil", label: "Cinta cierre fácil" },
  { value: "sello_doble_fondo", label: "Sello doble fondo" },
  { value: "sobre", label: "Sobre" },
  { value: "manga", label: "Manga" },
];
export const CAPAS = [
  { value: "monocapa", label: "Monocapa" },
  { value: "bicapa", label: "Bicapa" },
  { value: "tricapa", label: "Tricapa" },
];

const MATERIALES: Record<string, string> = { PEBD: "Baja (PEBD)", PEAD: "Alta (PEAD)", OTRO: "Otro" };
/** Como lo nombra el vendedor. */
export const nombreMaterial = (valor: string) => MATERIALES[valor.toUpperCase()] ?? valor;

const clave = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

/**
 * Colores para elegir: las filas de color de baja del Cotizador. «Negro alta» y similares
 * no son colores, sino el costo de ese color en otro material. El color actual se conserva
 * aunque no esté en el Cotizador.
 */
export function opcionesColor(filas: MaterialCotizador[], actual: string) {
  const opciones = filas
    .filter(f => f.activo && f.categoria === "COLOR" && (f.tipo_material === "PEBD" || f.tipo_material === ""))
    .map(f => f.nombre)
    .sort((a, b) => a.localeCompare(b, "es"));
  const igual = opciones.find(nombre => clave(nombre) === clave(actual));
  return { valor: igual ?? actual, opciones: igual || !actual ? opciones : [...opciones, actual] };
}

/** Versión del diseño vigente. No es `numero_version`, que también sube al corregir datos con el Excel. */
export const versionDiseno = (producto: Pick<ProductoComercialDetalle, "disenos">) => producto.disenos?.[0]?.version ?? "1.0";

export function siguienteVersion(producto: Pick<ProductoComercialDetalle, "disenos">): string {
  const [mayor, menor] = versionDiseno(producto).split(".");
  return `${mayor}.${Number(menor) + 1}`;
}

/** Última versión del producto, con la forma que usan la tabla, la ficha y el PDF. */
export function versionActual(producto: ProductoComercialDetalle, categoria: string): ProductoBusquedaResultado | undefined {
  const version = [...producto.versiones].sort((a, b) => b.numero_version - a.numero_version)[0];
  if (!version) return undefined;
  return {
    ...version,
    producto_id: producto.id,
    producto_codigo: producto.codigo,
    producto_nombre: producto.nombre,
    producto_descripcion: producto.descripcion,
    unidad_medida: producto.unidad_medida,
    categoria,
    subcategoria_id: producto.subcategoria,
    subcategoria: producto.subcategoria_nombre,
    version_id: version.id,
    version_numero: version.numero_version,
    imagen: producto.imagen,
    especificacion_bolsa: version.especificacion_bolsa ?? undefined,
    especificacion_bobina: version.especificacion_bobina ?? undefined,
  } as unknown as ProductoBusquedaResultado;
}

/** «1,34» o, en bolsas de centavos, «0,0562». */
export function formatoBs(valor: string): string {
  const numero = Number(valor);
  const decimales = numero < 1 ? 4 : 2;
  return numero.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: decimales });
}

/** Precio de un margen; sin elección, el del margen más alto (cliente final). */
export function precioDeMargen(precio: PrecioProducto | undefined, margen: string) {
  if (!precio?.precios.length) return undefined;
  return precio.precios.find(p => p.margen === margen)
    ?? precio.precios.reduce((mayor, p) => (Number(p.porcentaje) > Number(mayor.porcentaje) ? p : mayor));
}

/** Descarga una imagen y la convierte a JPEG sobre fondo blanco, sea cual sea su formato. */
export async function fotoComoJpeg(url: string): Promise<string> {
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(`No se pudo descargar la foto (${respuesta.status}).`);
  const imagen = await createImageBitmap(await respuesta.blob());
  const lienzo = document.createElement("canvas");
  lienzo.width = imagen.width;
  lienzo.height = imagen.height;
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("El navegador no permite preparar la foto.");
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(0, 0, lienzo.width, lienzo.height);
  contexto.drawImage(imagen, 0, 0);
  return lienzo.toDataURL("image/jpeg", 0.9);
}

/** Fila del Cotizador con la que se calcula el precio de un producto. */
export function resolverMaterialCotizador(
  especificacion: Record<string, unknown> | undefined,
  materiales: MaterialCotizador[],
): MaterialCotizador | undefined {
  const materialId = Number(especificacion?.material_cotizador ?? 0);
  const vinculado = materiales.find((item) => item.id === materialId && item.activo);
  if (vinculado) return vinculado;

  // Algunas versiones históricas no tienen material_cotizador_id. En ese caso
  // se usa el material de color solo si color y tipo de polímero coinciden de
  // forma exacta y el resultado es único; nunca se elige una tarifa ambigua.
  const color = clave(String(especificacion?.color_bolsa ?? ""));
  const tipoMaterial = clave(String(especificacion?.material ?? ""));
  if (!color) return undefined;

  const coincidencias = materiales.filter((item) =>
    item.activo &&
    item.categoria === "COLOR" &&
    clave(item.nombre) === color &&
    (!tipoMaterial || clave(item.tipo_material ?? "") === tipoMaterial),
  );
  return coincidencias.length === 1 ? coincidencias[0] : undefined;
}
