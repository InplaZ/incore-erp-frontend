/** Decide qué parámetros se guardan al generar una OT, sin borrar lo que confirmó el cliente. */

type Parametros = Record<string, unknown>;

const NO_EDITABLES = new Set(["id", "orden_produccion", "created_at", "updated_at"]);
const NUMERO = /^-?(0|[1-9]\d*)(\.\d+)?$/;

function normalizar(valor: unknown): unknown {
  if (valor === null || valor === undefined) return "";
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (typeof valor === "object") {
    return Object.entries(valor)
      .filter(([campo]) => campo !== "id")
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([campo, item]) => [campo, normalizar(item)]);
  }
  const texto = String(valor).trim();
  return NUMERO.test(texto) ? String(Number(texto)) : texto;
}

export const sonIguales = (a: unknown, b: unknown) =>
  JSON.stringify(normalizar(a)) === JSON.stringify(normalizar(b));

const estaVacio = (valor: unknown) =>
  valor === null || valor === undefined || valor === "" || (Array.isArray(valor) && valor.length === 0);

/**
 * Devuelve solo los campos que se deben enviar.
 *
 * Un campo vacío en el formulario se envía únicamente si el jefe lo vació: si ya
 * empezó vacío, el formulario no conocía el dato y la OT conserva el del pedido.
 */
export function parametrosParaGuardar(
  enOrden: object,
  alAbrir: object,
  enFormulario: object,
): Parametros {
  const orden = enOrden as Parametros;
  const inicial = alAbrir as Parametros;
  return Object.fromEntries(
    Object.entries(enFormulario).filter(([campo, valor]) => {
      if (NO_EDITABLES.has(campo) || sonIguales(valor, orden[campo])) return false;
      return !estaVacio(valor) || !sonIguales(valor, inicial[campo]);
    }),
  );
}

/** Campos de la sección "Bobina" que tienen un parámetro equivalente en la OT. */
const BOBINA_A_EXTRUSION: Record<string, string> = {
  ancho_bobina: "ancho_desdoblado",
  ancho_doblado_bobina: "ancho_extrusion",
  fuelle_izquierdo_bobina: "fuelle_izquierdo",
  fuelle_derecho_bobina: "fuelle_derecho",
  fuelle_superior_bobina: "fuelle_superior",
  fuelle_inferior_bobina: "fuelle_inferior",
  configuracion_pelicula: "configuracion_pelicula",
  diametro_nucleo: "diametro_nucleo",
  tipo_nucleo: "tipo_nucleo",
  largo_desdoblado_bobina: "largo_desdoblado_bobina",
  largo_doblado_bobina: "largo_doblado_bobina",
  diametro: "diametro",
  peso_bobina: "peso_bobina",
  otras_caracteristicas_bobina: "otras_caracteristicas_bobina",
};

/** Lleva a Extrusión lo que el jefe cambió en la sección "Bobina". */
export function extrusionConBobina<T extends object>(
  extrusion: T,
  alAbrir: object,
  valores: Parametros,
  valoresAlAbrir: Parametros,
): T {
  const resultado = { ...extrusion } as Parametros;
  const inicial = alAbrir as Parametros;
  const cambio = (campo: string) => !sonIguales(valores[campo], valoresAlAbrir[campo]);
  const copiar = (origen: string, destino: string) => {
    // Lo escrito directamente en Extrusión tiene prioridad.
    if (!cambio(origen) || !sonIguales(resultado[destino], inicial[destino])) return;
    resultado[destino] = valores[origen] === "" ? null : valores[origen];
  };
  for (const [origen, destino] of Object.entries(BOBINA_A_EXTRUSION)) copiar(origen, destino);
  // Sin ancho doblado, la película se extruye al ancho de la bobina.
  if (estaVacio(valores.ancho_doblado_bobina)) copiar("ancho_bobina", "ancho_extrusion");
  for (const campo of ["configuracion_pelicula", "tipo_nucleo", "otras_caracteristicas_bobina"]) {
    if (campo in resultado) resultado[campo] ??= "";
  }
  return resultado as T;
}
