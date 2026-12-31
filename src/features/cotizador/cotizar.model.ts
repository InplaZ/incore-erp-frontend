import type { FormalizarCotizacionWizardPayload } from "@/features/comercial/comercial.types";
import { porcentajeDeMonto } from "@/features/comercial/utils/descuento";
import { numero, ventaPorSegunUnidad } from "@/features/comercial/utils/peso";
import type { DesglosePrecio } from "@/features/comercial/utils/precioCotizador";
import { maquinaMasCercana, resumirProceso, type ResumenProceso } from "@/features/viabilidad/requerimientos/viabilidadPrevia.model";
import type { EvaluarViabilidadResponse } from "@/features/viabilidad/viabilidad.types";

import type { MargenComercial, MaterialCotizador, TipoMaterialCotizador } from "./cotizador.types";

/** Lo que se escribe para un cliente. Los números quedan como texto: aceptan coma y punto. */
export interface DatosCotizar {
  tipo: "bolsa" | "bobina";
  ancho: string;
  /** Largo de la bolsa en cm, o metros de cada rollo. */
  largo: string;
  micraje: string;
  material: TipoMaterialCotizador;
  color: string;
  cantidad: string;
  porKilos: boolean;
  /** Caras impresas: ninguna, una o las dos. */
  caras: 0 | 1 | 2;
  /** Colores de cada cara. 0 es sin elegir; 5 es «5 o más» y el número exacto va aparte. */
  coloresA: number;
  coloresB: number;
  exactoA: string;
  exactoB: string;
  tratamiento: string;
  fuelle: boolean;
  fuelleLado: string;
  fuelleFondo: string;
  capas: string;
  sello: string;
  troquel: string;
  factura: boolean;
  margenId: string;
  /** Se guarda la casilla que se escribió; la otra sale de ella. */
  descuento: { en: "porcentaje" | "monto"; valor: string };
}

export const DATOS_VACIOS: DatosCotizar = {
  tipo: "bolsa", ancho: "", largo: "", micraje: "", material: "PEBD", color: "Blanco", cantidad: "", porKilos: false,
  caras: 0, coloresA: 0, coloresB: 0, exactoA: "5", exactoB: "5", tratamiento: "solido", fuelle: false, fuelleLado: "", fuelleFondo: "",
  capas: "monocapa", sello: "fondo", troquel: "plana", factura: false, margenId: "", descuento: { en: "porcentaje", valor: "" },
};

export const NOMBRE_MATERIAL: Record<TipoMaterialCotizador, string> = {
  PEBD: "PEBD (baja)", PEAD: "PEAD (alta)", PP: "PP", BOPP: "BOPP", OTRO: "Otro",
};
/** Los que tienen fórmula de peso. En los demás, los kilos los pone quien cotiza. */
const CON_PESO = new Set<TipoMaterialCotizador>(["PEBD", "PEAD", "PP"]);
export const tienePeso = (material: TipoMaterialCotizador) => CON_PESO.has(material);

export const TROQUELES = [
  ["plana", "Plana"], ["camiseta", "Camiseta"], ["boutique", "Boutique"], ["boutique_reforzada", "Boutique reforzada"],
  ["rinonera", "Riñonera"], ["asa", "Con asa"], ["solapa", "Solapa"], ["adhesiva", "Cinta adhesiva"],
  ["cierre_facil", "Cierre fácil"], ["sello_doble_fondo", "Sello doble fondo"], ["sobre", "Sobre"], ["manga", "Manga"],
] as const;
/** Ofertas comerciales todavía no acepta estos troqueles: se evalúan y se cotizan, pero no se crea la oferta. */
export const TROQUELES_SIN_OFERTA = new Set(["sobre", "manga"]);

const COMPRA: Record<string, string> = {
  "mayorista": "Compra varias cantidades para revender en su tienda.",
  "distribuidor": "Reparte a diferentes lugares.",
  "cliente final": "Compra para su propio uso. Es el que sale para un cliente nuevo.",
};
export const explicaMargen = (margen: MargenComercial | undefined) => COMPRA[margen?.nombre.trim().toLowerCase() ?? ""] ?? "";

/** Margen que sale elegido: «Cliente final» o, si no existe, el más alto. */
export function margenInicial(margenes: MargenComercial[]) {
  return margenes.find((m) => m.nombre.trim().toLowerCase() === "cliente final")
    ?? [...margenes].sort((a, b) => Number(b.porcentaje) - Number(a.porcentaje))[0];
}

// ── Números ────────────────────────────────────────────────────────────────

/** «38,5» o «38.5». 0 si está vacío, no es un número o no es mayor que cero. */
export function leerNumero(texto: string, decimales = 2): number {
  const limpio = texto.trim().replace(",", ".");
  if (!/^\d*\.?\d*$/.test(limpio)) return 0;
  const valor = Number(limpio);
  return Number.isFinite(valor) && valor > 0 ? Number(valor.toFixed(decimales)) : 0;
}

/** Como leerNumero, pero «20.000» son veinte mil: así se escriben las cantidades y los montos. */
export function leerCantidad(texto: string, decimales = 2): number {
  const limpio = texto.trim();
  return leerNumero(/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(limpio) ? limpio.replaceAll(".", "") : limpio, decimales);
}

// ── Material ───────────────────────────────────────────────────────────────

const clave = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const GENERAL: Partial<Record<TipoMaterialCotizador, string>> = { PEAD: "alta", PP: "pp", BOPP: "bopp" };
const filasDe = (materiales: MaterialCotizador[], tipo: TipoMaterialCotizador) => materiales.filter((m) => m.activo && m.tipo_material === tipo);

/** Solo los materiales con al menos un precio cargado. */
export const materialesConPrecio = (materiales: MaterialCotizador[]) =>
  (Object.keys(NOMBRE_MATERIAL) as TipoMaterialCotizador[]).filter((tipo) => filasDe(materiales, tipo).length > 0);

/** Los colores salen de las filas de baja; los demás materiales suman sus filas con nombre propio. */
export function coloresDe(materiales: MaterialCotizador[], tipo: TipoMaterialCotizador): string[] {
  const propias = filasDe(materiales, tipo).map((m) => m.nombre);
  const general = GENERAL[tipo];
  if (!general) return propias.sort((a, b) => a.localeCompare(b, "es"));
  const colores = filasDe(materiales, "PEBD").filter((m) => m.categoria === "COLOR").map((m) => m.nombre);
  const otras = propias.filter((nombre) => clave(nombre) !== general && !colores.some((color) => clave(nombre) === `${clave(color)} ${general}`));
  return [...colores, ...otras].sort((a, b) => a.localeCompare(b, "es"));
}

/** Precio que le toca a ese color: el suyo («Negro alta») o, si no tiene, el general del material («Alta»). */
export function filaMaterial(materiales: MaterialCotizador[], tipo: TipoMaterialCotizador, color: string): MaterialCotizador | undefined {
  const filas = filasDe(materiales, tipo);
  const general = GENERAL[tipo];
  const nombres = general ? [clave(color), `${clave(color)} ${general}`, general] : [clave(color)];
  for (const nombre of nombres) {
    const fila = filas.find((m) => clave(m.nombre) === nombre);
    if (fila) return fila;
  }
  return undefined;
}

// ── Lo que falta y las medidas ─────────────────────────────────────────────

export type Campo = "ancho" | "largo" | "micraje" | "cantidad" | "fuelle" | "coloresA" | "coloresB" | "color";

export interface Medidas {
  ancho: number;
  largo: number;
  micraje: number;
  cantidad: number;
  fuelleLado: number;
  fuelleFondo: number;
  anchoCerrado: number;
  largoCerrado: number;
  coloresA: number;
  coloresB: number;
  falta: Array<{ campo: Campo; texto: string }>;
  /** El fuelle no cabe en la bolsa. */
  fuelleGrande: boolean;
}

const cuantos = (elegido: number, exacto: string) => {
  if (elegido < 5) return elegido;
  const valor = Number(exacto);
  return Number.isInteger(valor) && valor >= 5 && valor <= 12 ? valor : 0;
};

export function medir(datos: DatosCotizar, fila: MaterialCotizador | undefined): Medidas {
  const bolsa = datos.tipo === "bolsa";
  const ancho = leerNumero(datos.ancho);
  const largo = leerNumero(datos.largo);
  const micraje = leerNumero(datos.micraje);
  const cantidad = leerCantidad(datos.cantidad, 3);
  const conFuelle = bolsa && datos.fuelle;
  const fuelleLado = conFuelle ? leerNumero(datos.fuelleLado) : 0;
  const fuelleFondo = conFuelle ? leerNumero(datos.fuelleFondo) : 0;
  const coloresA = datos.caras ? cuantos(datos.coloresA, datos.exactoA) : 0;
  const coloresB = datos.caras === 2 ? cuantos(datos.coloresB, datos.exactoB) : 0;
  const anchoCerrado = Number((ancho - 2 * fuelleLado).toFixed(2));
  const largoCerrado = Number((largo - fuelleFondo).toFixed(2));

  const falta: Medidas["falta"] = [];
  const pedir = (campo: Campo, texto: string) => falta.push({ campo, texto });
  if (!ancho) pedir("ancho", "el ancho");
  if (!largo) pedir("largo", bolsa ? "el largo" : "los metros por rollo");
  if (!micraje) pedir("micraje", "el espesor");
  if (!fila) pedir("color", "el color");
  const deQue = datos.caras === 2 ? " la cara A" : "";
  if (datos.caras && !coloresA) pedir("coloresA", `cuántos colores lleva${deQue}${datos.coloresA ? ", de 5 a 12" : ""}`);
  if (datos.caras === 2 && !coloresB) pedir("coloresB", `cuántos colores lleva la cara B${datos.coloresB ? ", de 5 a 12" : ""}`);
  if (conFuelle && !fuelleLado && !fuelleFondo) pedir("fuelle", "la medida del fuelle");
  if (!tienePeso(datos.material) && !datos.porKilos) pedir("cantidad", `la cantidad en kilos (el ${NOMBRE_MATERIAL[datos.material]} no tiene peso por medida)`);
  else if (!cantidad) pedir("cantidad", "la cantidad");
  else if (!datos.porKilos && !Number.isInteger(cantidad)) pedir("cantidad", `una cantidad entera de ${bolsa ? "bolsas" : "rollos"}`);

  return {
    ancho, largo, micraje, cantidad, fuelleLado, fuelleFondo, anchoCerrado, largoCerrado, coloresA, coloresB, falta,
    fuelleGrande: Boolean(conFuelle && ancho && largo && (anchoCerrado <= 0 || largoCerrado <= 0)),
  };
}

export const unidadDe = (datos: DatosCotizar) => (datos.porKilos ? "kg" : datos.tipo === "bobina" ? "bobina" : "unidad");

/** Las características, con la misma forma que usa Ofertas comerciales para un producto nuevo. */
export function especificar(datos: DatosCotizar, medidas: Medidas, fila: MaterialCotizador | undefined) {
  const impresion = datos.caras > 0;
  // La oferta guarda como color el nombre del precio («Alta»): el color pedido va aparte para que no se pierda.
  const color = fila && clave(fila.nombre) !== clave(datos.color) ? `Color: ${datos.color}` : "";
  const sinCero = (valor: number) => valor || null;
  return {
    tipo_producto: datos.tipo,
    especificacion: {
      material: fila?.tipo_material || datos.material,
      material_cotizador: fila?.id ?? null,
      color_bolsa: fila?.nombre ?? datos.color,
      capas: datos.capas,
      apto_alimento: false,
      micraje: sinCero(medidas.micraje),
      impresion,
      cara_impresion: impresion ? (datos.caras === 2 ? "dos_caras" : "una_cara") : "",
      colores_cara_a: sinCero(medidas.coloresA),
      colores_cara_b: sinCero(medidas.coloresB),
      tratamiento_impresion: datos.tratamiento,
      otras_caracteristicas: color,
    } as Record<string, unknown>,
    ...(datos.tipo === "bolsa" ? {
      especificacion_bolsa: {
        ancho_desdoblado: sinCero(medidas.ancho),
        ancho_doblado: sinCero(medidas.anchoCerrado),
        largo_desdoblado: sinCero(medidas.largo),
        largo_doblado: sinCero(medidas.largoCerrado),
        fuelle: datos.fuelle,
        fuelle_izquierdo: sinCero(medidas.fuelleLado),
        fuelle_derecho: sinCero(medidas.fuelleLado),
        fuelle_inferior: sinCero(medidas.fuelleFondo),
        fuelle_superior: null,
        tipo_sello: datos.sello,
        tipo_troquel: datos.troquel,
        pestana: "sin_pestana",
      } as Record<string, unknown>,
    } : {
      especificacion_bobina: {
        ancho: sinCero(medidas.ancho),
        ancho_desdoblado: sinCero(medidas.ancho),
        ancho_doblado: sinCero(medidas.ancho),
        longitud: sinCero(medidas.largo),
        configuracion_pelicula: "tubular",
      } as Record<string, unknown>,
    }),
  };
}

export type ProductoCotizado = ReturnType<typeof especificar>;

// ── Viabilidad en palabras ─────────────────────────────────────────────────

const AREAS: Record<string, string> = { extrusion: "Extrusión", flexografia: "Flexografía", confeccion: "Confección" };
export const nombreArea = (proceso: string) => AREAS[proceso.toLowerCase()] ?? proceso;

export interface Veredicto {
  estado: "viable" | "no_viable" | "por_confirmar";
  /** La ruta con una máquina por área, o por qué no se puede. */
  texto: string;
  areas: Array<{ nombre: string } & ResumenProceso>;
}

const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

export function dictaminar(resultado: EvaluarViabilidadResponse): Veredicto {
  const estado = resultado.estado_global ?? (resultado.viable_global ? "viable" : "no_viable");
  const areas = resultado.ruta.map((proceso) => ({
    nombre: nombreArea(proceso), proceso, ...resumirProceso(resultado.resultados_por_proceso?.[proceso]),
  }));

  if (estado === "viable") {
    const texto = areas.map((area) => `${area.nombre}: ${area.maquinas.find((m) => m.estado === "apta" && m.nota !== "completa el troquel")?.nombre ?? "lista"}`).join(" → ");
    return { estado, texto, areas };
  }
  if (estado === "no_viable") {
    const texto = areas.filter((area) => resultado.procesos_no_viables.includes(area.proceso)).map((area) => {
      const detalle = resultado.resultados_por_proceso?.[area.proceso];
      const cercana = maquinaMasCercana(detalle?.resultados_evaluacion ?? detalle?.resultados ?? detalle?.no_viables ?? []);
      if (!cercana) return `${area.nombre}: ninguna máquina registrada trabaja este material.`;
      return `${area.nombre}: ninguna máquina llega. La más cercana, ${cercana.nombre}: ${cercana.fallas.map((f) => `${minuscula(f.pide)} (admite ${f.admite})`).join(" y ")}.`;
    }).join(" ");
    return { estado, texto, areas };
  }
  // Las medidas están completas: lo que queda pendiente es de la planta, no del cliente.
  const texto = areas.filter((area) => resultado.procesos_pendientes?.includes(area.proceso) ?? area.aptas === 0).map((area) => {
    const sinLimite = area.maquinas.find((m) => m.estado === "candidata" && m.nota);
    return `${area.nombre}: ${minuscula(sinLimite ? `${sinLimite.nombre} está ${sinLimite.nota}` : area.maquinas.some((m) => m.estado === "detenida") ? "Las máquinas que podrían hacerlo están detenidas" : area.titulo.replace(/\.$/, ""))}.`;
  }).join(" ");
  return { estado: "por_confirmar", texto, areas };
}

// ── Estado del resultado ───────────────────────────────────────────────────

export type EstadoResultado = "falta" | "fuelle" | "calculando" | "error" | "viable" | "no_viable" | "por_confirmar" | "en_revision";

export const FONDO: Record<EstadoResultado, string> = {
  viable: "bg-green-700", no_viable: "bg-red-700", fuelle: "bg-red-700", error: "bg-red-700",
  falta: "bg-amber-800", por_confirmar: "bg-amber-800", calculando: "bg-slate-600", en_revision: "bg-blue-800",
};
export const TITULO: Record<EstadoResultado, string> = {
  viable: "Sí se puede fabricar", no_viable: "No se puede con estas medidas", fuelle: "Revisa el fuelle", error: "No se pudo calcular",
  falta: "Falta un dato", por_confirmar: "Producción debe confirmarlo", calculando: "Calculando…", en_revision: "Producción lo está revisando",
};

// ── Precio ─────────────────────────────────────────────────────────────────

const centavos = (valor: number) => Math.round((valor + Number.EPSILON) * 100) / 100;

export interface PrecioFinal {
  kilos: number;
  subtotal: number;
  /** Lo que se descuenta, en Bs y en %. El % va con ocho decimales para que los Bs salgan exactos. */
  descuento: { monto: number; porcentaje: string };
  descuentoExcesivo: boolean;
  total: number;
  porKilo: number;
  /** Por una bolsa o un rollo; null si el material no tiene peso por medida. */
  porUnidad: number | null;
  bajoElCosto: boolean;
}

/** Lo escrito en el descuento no es un número («1,2,3»). Vacío o cero es sin descuento. */
export const descuentoMalEscrito = ({ valor }: DatosCotizar["descuento"]) => !/^\s*$|^0*[.,]?0*$/.test(valor) && !leerCantidad(valor, 8);

export function calcularTotal(kilos: number, pesoUnitario: number, desglose: DesglosePrecio, factorFactura: number, descuento: DatosCotizar["descuento"]): PrecioFinal {
  const subtotal = kilos * desglose.precio;
  const escrito = descuento.en === "porcentaje" ? leerNumero(descuento.valor, 8) : leerCantidad(descuento.valor);
  const pedido = descuento.en === "porcentaje" ? subtotal * escrito / 100 : escrito;
  const descuentoExcesivo = pedido > 0 && centavos(pedido) >= centavos(subtotal);
  const porcentaje = descuentoExcesivo || !escrito ? "0" : descuento.en === "porcentaje" ? String(escrito) : porcentajeDeMonto(escrito, subtotal);
  const total = centavos(subtotal * (1 - Number(porcentaje) / 100));
  const porKilo = desglose.precio * (1 - Number(porcentaje) / 100);
  const costo = desglose.costoBase * (desglose.factura === null ? 1 : factorFactura);
  return {
    kilos, subtotal: centavos(subtotal), descuento: { monto: centavos(centavos(subtotal) - total), porcentaje }, descuentoExcesivo, total,
    porKilo, porUnidad: pesoUnitario ? porKilo * pesoUnitario : null,
    bajoElCosto: Number(porcentaje) > 0 && porKilo < costo - 1e-9,
  };
}

// ── Oferta ─────────────────────────────────────────────────────────────────

export function armarOferta({ datos, medidas, producto, categoriaId, precioLista, descuentoPorcentaje, clienteId, contactoId, ahora }: {
  datos: DatosCotizar;
  medidas: Medidas;
  producto: ProductoCotizado;
  categoriaId: number;
  precioLista: string;
  descuentoPorcentaje: string;
  clienteId: number;
  contactoId: number | null;
  ahora: Date;
}): FormalizarCotizacionWizardPayload {
  const cantidad = String(medidas.cantidad);
  const unidad = unidadDe(datos);
  return {
    solicitud: {
      cuenta_comercial: clienteId,
      ...(contactoId ? { contacto: contactoId } : {}),
      fecha: ahora.toISOString(),
      descripcion: `Cotización comercial: ${datos.tipo} de ${numero(medidas.ancho)} × ${numero(medidas.largo)} ${datos.tipo === "bolsa" ? "cm" : "m"}, ${numero(medidas.micraje)} µm`,
      cantidad_unidades: datos.tipo === "bolsa" && !datos.porKilos ? cantidad : "0",
      cantidad_kg: datos.porKilos ? cantidad : "0",
      fecha_entrega: null,
      lugar_entrega: "",
      tipo_lugar_entrega: "casa_matriz",
      departamento_entrega: "LP",
      empresa_transporte: "",
      sucursal_entrega: "montes",
      observaciones: "",
      prioridad: "normal",
    },
    // Las mismas condiciones con las que empieza una oferta nueva; se cambian ahí.
    cotizacion: {
      observaciones: "",
      moneda: "BOB",
      condiciones: {
        forma_pago: "Contado", plazo_entrega_dias: 15, tipo_dias: "calendario", inicio_plazo: "confirmacion", fecha_entrega_comprometida: null,
        tipo_lugar_entrega: "casa_matriz", departamento_destino: "LP", ciudad_destino: "", ubicacion_cliente: null, sucursal_inplaz: "",
        observaciones_comerciales: "",
      },
    },
    detalles: [{
      ...producto,
      especificacion: { ...producto.especificacion, categoria_producto: categoriaId },
      cantidad,
      precio_lista: precioLista,
      descuento_porcentaje: descuentoPorcentaje,
      costo_estimado: null,
      unidad_comercial: unidad,
      venta_por: ventaPorSegunUnidad(unidad, datos.tipo),
      peso_kg: datos.porKilos ? cantidad : null,
    }],
  };
}
