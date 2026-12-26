import type { CuentaComercial, CuentaComercialCreate, EtapaCRM } from "./comercial.types";
import { getClientName } from "./utils/comercial.formatters";

/** Lista de clientes: qué se ve en cada vista, la búsqueda y los totales por etapa. */

export type VistaClientes = "mis" | "todos" | "sin_asignar" | "inactivos";
export type OrdenClientes = "recientes" | "alfabetico";
export type FiltroEtapa = EtapaCRM | "sin_etapa";

export const ETAPAS: { valor: Exclude<EtapaCRM, "">; nombre: string; detalle: string }[] = [
  { valor: "contacto", nombre: "Primer contacto", detalle: "Recién registrado" },
  { valor: "lead", nombre: "Interesado", detalle: "Mostró interés, sin oferta" },
  { valor: "oportunidad", nombre: "En negociación", detalle: "Ya se le prepara una oferta" },
  { valor: "cliente", nombre: "Ya compró", detalle: "Tiene al menos un pedido" },
];

export const nombreEtapa = (etapa: EtapaCRM) =>
  ETAPAS.find((item) => item.valor === etapa)?.nombre ?? "Sin etapa";

/** Los inactivos solo aparecen en su propia vista. */
export function clientesDeVista(
  clientes: CuentaComercial[],
  vista: VistaClientes,
  usuarioId: number | undefined,
): CuentaComercial[] {
  if (vista === "inactivos") return clientes.filter((c) => c.estado === "inactivo");
  const activos = clientes.filter((c) => c.estado !== "inactivo");
  if (vista === "mis") return activos.filter((c) => c.ejecutivo_asignado === usuarioId);
  if (vista === "sin_asignar") return activos.filter((c) => c.ejecutivo_asignado === null);
  return activos;
}

const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Palabras que comparten muchas empresas: por sí solas no indican que sea la misma. */
const PALABRAS_COMUNES = new Set([
  "srl", "ltda", "sa", "sas", "bolivia", "boliviana", "cia", "compania", "empresa", "ind", "industria", "industrias",
  "industrial", "comercial", "distribuidora", "importadora", "exportadora", "fabrica", "grupo", "panaderia",
  "embutidos", "alimentos", "productos", "servicios", "tienda", "supermercado", "del", "los", "las", "para",
]);

const palabrasPropias = (nombre: string) =>
  normalizar(nombre).replace(/\./g, "").split(/[^a-z0-9]+/).filter((palabra) => palabra.length > 2 && !PALABRAS_COMUNES.has(palabra));

/** Clientes cuyo nombre se parece: «Venado S.R.L.» e «IND. VENADO». */
export function clientesParecidos(clientes: CuentaComercial[], nombres: (string | undefined)[]): CuentaComercial[] {
  const escritos = nombres.map((nombre) => palabrasPropias(nombre ?? "")).filter((palabras) => palabras.length);
  return clientes.filter((c) =>
    [getClientName(c), c.nombre_comercial, c.razon_social, c.alias]
      .map((nombre) => palabrasPropias(nombre ?? ""))
      .some((palabras) => palabras.length > 0 && escritos.some((escrito) => {
        const [corto, largo] = escrito.length <= palabras.length ? [escrito, palabras] : [palabras, escrito];
        return corto.every((palabra) => largo.includes(palabra));
      })));
}

/** Con quién hablar: el contacto principal, otro que tenga teléfono o, si no hay, la empresa. */
export function contactoParaLlamar(cliente: CuentaComercial): { nombre: string; telefono: string } {
  const personas = [cliente.contacto_principal, ...cliente.contactos].filter((item) => item !== null);
  const persona = personas.find((item) => item.telefono) ?? (cliente.telefono ? undefined : personas[0]);
  return persona
    ? { nombre: [persona.nombres, persona.apellido_paterno].filter(Boolean).join(" "), telefono: persona.telefono ?? "" }
    : { nombre: "", telefono: cliente.telefono ?? "" };
}

type Documento = Pick<CuentaComercialCreate, "documento_identidad" | "numero_documento" | "complemento_documento">;

/** La misma regla que aplica el backend: tipo, número y complemento iguales. */
export function clienteConDocumento(clientes: CuentaComercial[], documento: Documento): CuentaComercial | undefined {
  const numero = documento.numero_documento?.trim();
  if (!numero) return undefined;
  return clientes.find((c) =>
    c.numero_documento === numero
    && (c.complemento_documento ?? "") === (documento.complemento_documento ?? "")
    && (!c.documento_identidad || c.documento_identidad === documento.documento_identidad));
}

/** Están todas las palabras buscadas, sin importar tildes ni mayúsculas. */
export function coincide(datos: (string | number | null | undefined)[], texto: string): boolean {
  const contenido = normalizar(datos.filter(Boolean).join(" "));
  return normalizar(texto).split(/\s+/).every((palabra) => contenido.includes(palabra));
}

export function buscarClientes(clientes: CuentaComercial[], texto: string): CuentaComercial[] {
  if (!texto.trim()) return clientes;
  return clientes.filter((c) => coincide([
    c.nombre_comercial, c.razon_social, c.alias, c.numero_documento, c.codigo_cliente,
    c.nombres, c.apellido_paterno, c.apellido_materno, c.telefono, c.correo,
    ...c.contactos.flatMap((p) => [p.nombres, p.apellido_paterno, p.apellido_materno, p.telefono, p.correo]),
  ], texto));
}

export const filtrarEtapa = (clientes: CuentaComercial[], etapa: FiltroEtapa) =>
  etapa === "" ? clientes : clientes.filter((c) => c.etapa_crm === (etapa === "sin_etapa" ? "" : etapa));

export function ordenarClientes(clientes: CuentaComercial[], orden: OrdenClientes): CuentaComercial[] {
  return [...clientes].sort((a, b) =>
    orden === "recientes"
      ? new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      : getClientName(a).localeCompare(getClientName(b), "es", { sensitivity: "base" }),
  );
}
