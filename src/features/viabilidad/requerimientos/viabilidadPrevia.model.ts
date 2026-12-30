import type {
  CriterioViabilidad,
  ResultadoMaquinaViabilidad,
  ResultadoProceso,
} from "@/features/viabilidad/viabilidad.types";

/** candidata: cumple lo ingresado hasta ahora; faltan datos para confirmarla. */
export type EstadoMaquina = "apta" | "candidata" | "descartada" | "detenida";

export interface MaquinaResumen {
  nombre: string;
  estado: EstadoMaquina;
  nota: string;
}

export interface ResumenProceso {
  titulo: string;
  aptas: number;
  /** Datos del producto que aún no se ingresaron. */
  falta: string[];
  maquinas: MaquinaResumen[];
}

const ORDEN: Record<EstadoMaquina, number> = { apta: 0, candidata: 1, descartada: 2, detenida: 3 };

const DATOS: Record<string, string> = {
  material: "material",
  capas: "capas",
  micronaje: "micraje",
  ancho: "ancho",
  ancho_bobina: "ancho",
  ancho_producto: "ancho",
  largo_producto: "largo",
  fuelle: "fuelle",
  fuelle_producto: "fuelle",
  tipo_sello: "tipo de sello",
  tipo_troquel: "troquel",
  colores: "cantidad de colores",
  cara_impresion: "caras de impresión",
  tratamiento_impresion: "tratamiento de impresión",
};

const vacio = (valor: unknown) => valor === null || valor === undefined || valor === "";
const numero = (valor: unknown) => String(Number(valor)).replace(".", ",");
const texto = (valor: unknown) => (Array.isArray(valor) ? valor : [valor]).map((v) => String(v).replaceAll("_", " ")).join(", ");

function rango(criterio: CriterioViabilidad): string | null {
  const capacidad = criterio.valor_capacidad as { min?: unknown; max?: unknown } | null | undefined;
  if (!capacidad || typeof capacidad !== "object" || vacio(capacidad.min) || vacio(capacidad.max)) return null;
  return `${numero(capacidad.min)} a ${numero(capacidad.max)}`;
}

/** Por qué una máquina no puede, dicho en corto. */
export function motivoDescarte(criterio: CriterioViabilidad): string {
  const limites = rango(criterio);
  const pedido = vacio(criterio.valor_solicitado) ? "" : ` ${texto(criterio.valor_solicitado)}`;
  switch (criterio.criterio) {
    case "micronaje":
      return limites ? `trabaja de ${limites} micras` : "no trabaja ese micraje";
    case "ancho":
    case "ancho_bobina":
    case "ancho_producto":
      return limites ? `ancho de ${limites} cm` : "no trabaja ese ancho";
    case "largo_producto":
      return limites ? `largo de ${limites} cm` : "no trabaja ese largo";
    case "fuelle":
    case "fuelle_producto":
      return limites ? `fuelle de ${limites} cm` : "no hace ese fuelle";
    case "colores":
      return limites ? `imprime de ${limites} colores` : "no imprime esa cantidad de colores";
    case "tipo_sello":
      return `no hace sello${pedido}`;
    case "tipo_troquel":
      return `no hace troquel${pedido}`;
    case "bolsa_sellada":
      return "solo troquela bolsas ya selladas";
    default:
      return (criterio.mensaje ?? `no cumple ${criterio.criterio.replaceAll("_", " ")}`).replace(/\.$/, "");
  }
}

const criteriosDe = (maquina: ResultadoMaquinaViabilidad) => maquina.criterios ?? maquina.criterios_evaluados ?? [];
const esPendiente = (criterio: CriterioViabilidad) => criterio.estado === "pendiente" || criterio.cumple === null;
const unicos = (valores: string[]) => [...new Set(valores)];

/** Una fila por máquina física, con la capacidad que mejor le va al producto. */
function obtenerMaquinas(
  detalle: ResultadoProceso | undefined,
): ResultadoMaquinaViabilidad[] {
  if (!detalle) return [];

  const maquinas = [
    ...(detalle.resultados_evaluacion ?? detalle.resultados ?? []),
    ...(detalle.pendientes ?? []),
    ...(detalle.no_viables ?? []),
  ];

  // Agrupar por máquina física, no por capacidad de material.
  const agrupadas = new Map<string, ResultadoMaquinaViabilidad[]>();

  for (const maquina of maquinas) {
    const clave = String(maquina.maquinaria_id ?? maquina.equipo_id ?? maquina.equipo);

    if (!agrupadas.has(clave)) {
      agrupadas.set(clave, []);
    }

    agrupadas.get(clave)!.push(maquina);
  }

  // Una máquina es apta si alguna de sus capacidades cumple
  // todos los criterios y está operativa.
  return Array.from(agrupadas.values()).map((capacidades) => {
    const viable = capacidades.find(
      (m) =>
        m.resultado === "viable" &&
        m.cumple === true &&
        m.disponibilidad === "operativo",
    );

    if (viable) return viable;

    // Preferir la capacidad con el material correspondiente si
    // alguna está pendiente, antes de mostrar una incompatible.
    const pendiente = capacidades.find(
      (m) => m.resultado === "pendiente" || m.cumple === null,
    );

    return pendiente ?? capacidades[0];
  });
}

function resumirMaquina(maquina: ResultadoMaquinaViabilidad): MaquinaResumen {
  const nombre = maquina.equipo ?? "Máquina";
  const criterios = criteriosDe(maquina);
  const fallas = criterios.filter((c) => c.cumple === false);
  const fallaProducto = fallas.some((c) => c.criterio === "ancho_producto");
  // El ancho de la bolsa ya explica el descarte: el de la bobina sería repetirlo.
  const motivos = unicos(fallas.filter((c) => !(fallaProducto && c.criterio === "ancho_bobina")).map(motivoDescarte));

  if (motivos.length > 0) return { nombre, estado: "descartada", nota: motivos.join("; ") };
  if (maquina.disponibilidad && maquina.disponibilidad !== "operativo") {
    return {
      nombre,
      estado: "detenida",
      nota: maquina.disponibilidad === "mantenimiento" ? "podría, pero está en mantenimiento" : "podría, pero está fuera de servicio",
    };
  }

  const nota = maquina.maquina_complementaria
    ? `con troquel en ${maquina.maquina_complementaria}`
    : maquina.es_troqueladora && maquina.resultado === "viable" ? "completa el troquel" : "";
  if (maquina.resultado === "viable") return { nombre, estado: "apta", nota };

  // El dato sí está en el producto: lo que falta es registrar el límite de la máquina.
  const sinRegistrar = unicos(
    criterios
      .filter((c) => esPendiente(c) && !vacio(c.valor_solicitado) && !maquina.maquina_complementaria)
      .map((c) => DATOS[c.criterio] ?? c.criterio.replaceAll("_", " ")),
  );
  return {
    nombre,
    estado: "candidata",
    nota: sinRegistrar.length > 0 ? `sin límite de ${sinRegistrar.join(" ni de ")} registrado` : nota,
  };
}

/** Lo que se pide y no se puede, con lo que admite la máquina. */
export interface FallaMaquina { pide: string; admite: string }

const MEDIDAS: Record<string, [nombre: string, unidad: string]> = {
  micronaje: ["Micraje", "micras"], ancho: ["Ancho", "cm"], ancho_bobina: ["Ancho", "cm"], ancho_producto: ["Ancho", "cm"],
  largo_producto: ["Largo", "cm"], fuelle: ["Fuelle", "cm"], fuelle_producto: ["Fuelle", "cm"], colores: ["Impresión de", "colores"],
};

/** Las fallas de una máquina y qué tan lejos está de poder: en cada límite, la proporción que se pasa. */
function fallasDe(maquina: ResultadoMaquinaViabilidad) {
  const fallas = new Map<string, FallaMaquina & { lejos: number }>();
  for (const c of criteriosDe(maquina).filter((criterio) => criterio.cumple === false)) {
    const medida = MEDIDAS[c.criterio];
    const nombre = medida?.[0] ?? (DATOS[c.criterio] ?? c.criterio.replaceAll("_", " ")).replace(/^./, (letra) => letra.toUpperCase());
    // El ancho del producto y el de la bobina son la misma falla: queda la primera.
    if (fallas.has(nombre)) continue;
    const limites = rango(c);
    const { min, max } = (c.valor_capacidad ?? {}) as { min?: unknown; max?: unknown };
    const valor = typeof c.valor_solicitado === "object" || vacio(c.valor_solicitado) ? null : Number(c.valor_solicitado);
    const sinCargar = Boolean(limites) && Number(max) === 0;
    fallas.set(nombre, {
      pide: medida ? [nombre, valor === null ? "" : numero(valor), valor === null ? "" : medida[1]].filter(Boolean).join(" ") : `${nombre} ${vacio(c.valor_solicitado) ? "" : texto(c.valor_solicitado)}`.trim(),
      admite: sinCargar ? "sin límite cargado" : limites && medida ? `${limites} ${medida[1]}` : typeof c.valor_capacidad === "object" && !Array.isArray(c.valor_capacidad) || vacio(c.valor_capacidad) ? "no lo hace" : texto(c.valor_capacidad),
      lejos: !limites || valor === null || sinCargar ? 1 : valor > Number(max) ? (valor - Number(max)) / Number(max) : (Number(min) - valor) / Number(min),
    });
  }
  return [...fallas.values()];
}

/** La máquina del área que menos cosas incumple y, si empatan, la de límite más próximo a lo pedido. */
export function maquinaMasCercana(maquinas: ResultadoMaquinaViabilidad[]): { nombre: string; fallas: FallaMaquina[] } | null {
  const lejos = (fallas: Array<{ lejos: number }>) => fallas.reduce((total, f) => total + f.lejos, 0);
  return obtenerMaquinas({ viable: false, resultados_evaluacion: maquinas })
    // La Troqueladora no fabrica la bolsa: no es una alternativa.
    .filter((m) => !m.es_troqueladora)
    .map((m) => ({ nombre: m.equipo ?? "Máquina", fallas: fallasDe(m) }))
    .filter((m) => m.fallas.length > 0)
    .sort((a, b) => a.fallas.length - b.fallas.length || lejos(a.fallas) - lejos(b.fallas))[0] ?? null;
}

const maquinasTexto = (cantidad: number) => `${cantidad} ${cantidad === 1 ? "máquina" : "máquinas"}`;

/** Qué máquinas del área siguen en carrera con lo ingresado hasta ahora y por qué salieron las demás. */
export function resumirProceso(detalle: ResultadoProceso | undefined): ResumenProceso {
  const evaluadas = obtenerMaquinas(detalle);
  const maquinas = [
    ...evaluadas.map(resumirMaquina),
    ...(detalle?.sin_material ?? []).map((nombre) => ({
      nombre, estado: "descartada" as const, nota: "no trabaja ese material",
    })),
  ].sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);

  // La Troqueladora ayuda, pero no fabrica la bolsa: no se cuenta como alternativa.
  const ayudantes = new Set(evaluadas.filter((m) => m.es_troqueladora).map((m) => m.equipo));
  const principales = maquinas.filter((m) => !ayudantes.has(m.nombre));
  const contar = (estado: EstadoMaquina) => principales.filter((m) => m.estado === estado).length;
  const aptas = contar("apta");
  const candidatas = contar("candidata");

  const falta = unicos(
    evaluadas
      .filter((m) => resumirMaquina(m).estado === "candidata")
      .flatMap((m) => criteriosDe(m).filter((c) => esPendiente(c) && vacio(c.valor_solicitado) && DATOS[c.criterio]))
      .map((c) => DATOS[c.criterio]),
  );

  const titulo =
    maquinas.length === 0
      ? "No hay máquinas registradas en esta área."
      : aptas > 0
        ? `${aptas} de ${maquinasTexto(principales.length)} ${aptas === 1 ? "puede" : "pueden"} hacerlo.`
        : candidatas > 0
          ? `Hasta ahora ${candidatas === 1 ? "queda" : "quedan"} ${candidatas} de ${maquinasTexto(principales.length)}.`
          : contar("detenida") > 0
            ? "Las máquinas que podrían hacerlo no están operativas."
            : "Ninguna máquina puede hacerlo.";

  return { titulo, aptas, falta, maquinas };
}
