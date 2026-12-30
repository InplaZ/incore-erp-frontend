/** Revisión técnica: qué falta evaluar y cómo se lee la especificación guardada de cada producto. */
import type { EspecificacionTecnicaSnapshot, RevisionTecnicaOferta, SnapshotValor } from "@/features/comercial/comercial.types";
import { textoFuelles } from "@/features/productos/fichaTecnica.model";
import { textoFicha } from "./liberacion/liberacion.model";
import { normalizar } from "./programacion/programacion.model";

/* ------------------------------------------------------------------- Lista */

export type FiltroRevision = "por_evaluar" | "observadas" | "aprobadas" | "todas";

export const FILTROS: Array<{ filtro: FiltroRevision; label: string }> = [
  { filtro: "por_evaluar", label: "Por evaluar" },
  { filtro: "observadas", label: "Observadas" },
  { filtro: "aprobadas", label: "Aprobadas" },
  { filtro: "todas", label: "Todas" },
];

/** Ya hay una versión más nueva de la oferta: esta queda como historial y solo se ve en «Todas». */
export const esHistorial = (r: RevisionTecnicaOferta) => (r.version_aceptada ? !r.version_aceptada.vigente : r.cotizacion?.es_ultima === false);

/** El servidor solo acepta evaluar la última versión en borrador o, en pedidos, la vigente. */
export const seEvalua = (r: RevisionTecnicaOferta) => !esHistorial(r) && (Boolean(r.version_aceptada) || r.cotizacion?.estado === "borrador");

export const pendientesDe = (r: RevisionTecnicaOferta) => r.productos.filter(p => p.estado === "pendiente").length;

/** Una revisión pasa a «observada» con el primer producto observado: mientras le queden productos, sigue por evaluar. */
export const porEvaluar = (r: RevisionTecnicaOferta) => seEvalua(r) && pendientesDe(r) > 0;

export function enFiltro(r: RevisionTecnicaOferta, filtro: FiltroRevision): boolean {
  if (filtro === "todas") return true;
  if (filtro === "por_evaluar") return porEvaluar(r);
  return !porEvaluar(r) && !esHistorial(r) && r.estado === (filtro === "observadas" ? "observada" : "aprobada");
}

export const tituloDe = (r: RevisionTecnicaOferta) => (r.pedido ? `Pedido ${r.pedido.numero}` : r.cotizacion?.numero ?? "Cotización");
export const clienteDe = (r: RevisionTecnicaOferta) => r.pedido?.cliente ?? r.cotizacion?.cliente ?? "";
export const versionDe = (r: RevisionTecnicaOferta) => `V${String(r.cotizacion?.version ?? r.version_aceptada?.numero ?? "—").padStart(2, "0")}`;

/** En el orden del servidor: la más reciente primero. */
export function filtrarRevisiones(revisiones: RevisionTecnicaOferta[], filtro: FiltroRevision, busqueda: string) {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  return revisiones.filter(r => {
    if (!enFiltro(r, filtro)) return false;
    const texto = normalizar([tituloDe(r), r.cotizacion?.numero, r.version_aceptada?.cotizacion, clienteDe(r), ...r.productos.flatMap(p => [p.producto.nombre, p.producto.codigo])].filter(Boolean).join(" "));
    return palabras.every(palabra => texto.includes(palabra));
  });
}

/* ------------------------------------------------------------------- Ficha */

export interface DatoFicha { campo: string; valor: string }
export interface GrupoFicha { titulo: string; datos: DatoFicha[] }

/** Los códigos que `textoFicha` no alcanza a escribir bien. */
const VALORES: Record<string, string> = { solido: "Color sólido", proteccion_uv: "Protección UV", cierre_facil: "Cierre fácil", corte_separacion: "Corte separación" };

type Campo = [clave: string, etiqueta: string, unidad?: string];

const MEDIDAS: Campo[] = [
  ["ancho_doblado", "Ancho doblado", "cm"], ["ancho_desdoblado", "Ancho desdoblado", "cm"], ["ancho", "Ancho desdoblado", "cm"],
  ["largo_doblado", "Largo doblado", "cm"], ["largo_desdoblado", "Largo desdoblado", "cm"],
  ["longitud", "Metros por rollo", "m"], ["metros", "Metros", "m"], ["diametro", "Diámetro", "cm"], ["diametro_nucleo", "Diámetro del núcleo"], ["tipo_nucleo", "Tipo de núcleo"], ["peso", "Peso"],
];
const MATERIAL: Campo[] = [
  ["material", "Material"], ["micraje", "Micraje", "micras"], ["capas", "Capas"], ["color_bolsa", "Color"], ["opacidad", "Opacidad"], ["laminado", "Laminado"],
];
const IMPRESION: Campo[] = [
  ["cara_impresion", "Caras"], ["color_impresion", "Colores"], ["colores_cara_a", "N.º colores cara A"], ["colores_cara_b", "N.º colores cara B"],
  ["tipo_impresion", "Tipo"], ["tipo_impresion_cara_a", "Tipo cara A"], ["tipo_impresion_cara_b", "Tipo cara B"], ["tratamiento_impresion", "Tratamiento"], ["posicion_impresion", "Posición"],
  ["denominacion_arte_cara_a", "Arte cara A"], ["denominacion_arte_cara_b", "Arte cara B"], ["numero_rodillo_cara_a", "Rodillo cara A"], ["numero_rodillo_cara_b", "Rodillo cara B"],
  ["distancia_impresion_superior", "Margen superior", "cm"], ["distancia_impresion_inferior", "Margen inferior", "cm"],
  ["distancia_impresion_izquierda", "Margen izquierdo", "cm"], ["distancia_impresion_derecha", "Margen derecho", "cm"],
  ["distancias_arte_cara_a", "Distancias arte cara A"], ["distancias_arte_cara_b", "Distancias arte cara B"],
  ["referencia_diseno", "Referencia"], ["archivo_color_impresion", "Archivo"], ["disenos_adicionales", "Otros archivos"],
];
const ACABADO: Campo[] = [
  ["tipo_troquel", "Troquel"], ["tipo_sello", "Sello"], ["pestana", "Pestaña"], ["configuracion_pelicula", "Película"], ["refilado", "Refilado"], ["medio", "Medio"],
  ["acabado_especial", "Acabado especial"], ["tratamientos_acabados_especiales", "Tratamientos"],
];
const NOTAS: Campo[] = [["otras_caracteristicas", "Otras características"], ["observaciones", "Observaciones"], ["motivo_cambio", "Motivo del cambio"]];

/** Números internos y fechas de registro: no dicen nada a quien evalúa. */
const INTERNOS = new Set(["id", "version", "numero_version", "estado", "fecha_version", "created_at", "updated_at", "usuario", "categoria_producto", "material_cotizador", "diseno", "producto"]);
/** Se muestran aparte, con su propio texto. */
const APARTE = new Set(["impresion", "apto_alimento", "fuelle", "fuelle_izquierdo", "fuelle_derecho", "fuelle_superior", "fuelle_inferior"]);
const CONOCIDOS = new Set([...MEDIDAS, ...MATERIAL, ...IMPRESION, ...ACABADO, ...NOTAS].map(([clave]) => clave));
/** Texto escrito por una persona: se deja tal cual. */
const LIBRES = new Set(["color_impresion", "color_bolsa", "referencia_diseno", "denominacion_arte_cara_a", "denominacion_arte_cara_b", "numero_rodillo_cara_a", "numero_rodillo_cara_b", "acabado_especial", ...NOTAS.map(([clave]) => clave)]);
const ARCHIVOS = new Set(["archivo_color_impresion", "disenos_adicionales"]);

const vacio = (valor: SnapshotValor | undefined) => valor === undefined || valor === null || valor === "" || (Array.isArray(valor) && valor.length === 0);

function texto(valor: SnapshotValor, clave: string): string {
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (valor === null) return "—";
  if (Array.isArray(valor)) return valor.map(v => texto(v, clave)).join(", ");
  if (typeof valor === "object") return Object.entries(valor).filter(([, v]) => !vacio(v)).map(([k, v]) => `${k.replaceAll("_", " ")} ${texto(v, k)}`).join(" · ");
  const crudo = String(valor);
  if (ARCHIVOS.has(clave)) return crudo.split("/").pop() ?? crudo;
  if (LIBRES.has(clave)) return crudo;
  return VALORES[crudo] ?? textoFicha(crudo);
}

function datosDe(valores: Record<string, SnapshotValor>, campos: Campo[]): DatoFicha[] {
  return campos.flatMap(([clave, campo, unidad]) => {
    const valor = valores[clave];
    // Una medida en cero es una medida que no se registró.
    if (vacio(valor) || (unidad && Number(valor) === 0)) return [];
    const escrito = texto(valor, clave);
    return escrito ? [{ campo, valor: unidad ? `${escrito} ${unidad}` : escrito }] : [];
  });
}

/** La especificación en el orden en que se evalúa. Lo que no se reconoce va en «Otros datos»: nada se pierde. */
export function fichaDe(s: EspecificacionTecnicaSnapshot): GrupoFicha[] {
  const forma = { ...s.especificacion_bolsa, ...s.especificacion_bobina };
  const version = { ...s.version };
  if (!vacio(forma.longitud)) delete version.metros;
  // La forma y la versión pueden traer notas distintas con el mismo nombre.
  const notas = [...datosDe(version, NOTAS), ...datosDe(forma, NOTAS)].filter((n, i, todas) => todas.findIndex(o => o.valor === n.valor) === i);
  const todo = { ...version, ...forma };

  const medidas = datosDe(todo, MEDIDAS);
  const fuelles = textoFuelles(todo);
  if (fuelles) medidas.push({ campo: "Fuelle", valor: fuelles });
  else if (s.especificacion_bolsa) medidas.push({ campo: "Fuelle", valor: todo.fuelle ? "Sí, sin medida registrada" : "Sin fuelle" });

  const material = datosDe(todo, MATERIAL);
  if (typeof todo.apto_alimento === "boolean") material.push({ campo: "Apto para alimentos", valor: todo.apto_alimento ? "Sí" : "No" });

  const otros = Object.entries(todo).flatMap(([clave, valor]) => {
    if (INTERNOS.has(clave) || APARTE.has(clave) || CONOCIDOS.has(clave) || clave.endsWith("_id") || vacio(valor)) return [];
    return [{ campo: textoFicha(clave), valor: texto(valor, clave) }];
  });

  return [
    { titulo: "Medidas", datos: medidas },
    { titulo: "Material", datos: material },
    { titulo: "Impresión", datos: todo.impresion === false ? [{ campo: "Impresión", valor: "Sin impresión" }] : datosDe(todo, IMPRESION) },
    { titulo: "Acabado", datos: datosDe(todo, ACABADO) },
    { titulo: "Notas", datos: notas },
    { titulo: "Otros datos", datos: otros },
  ].filter(g => g.datos.length > 0);
}
