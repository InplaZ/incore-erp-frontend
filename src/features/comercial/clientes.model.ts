import type { CuentaComercial, EtapaCRM } from "./comercial.types";
import { getClientName } from "./utils/comercial.formatters";

/** Lista de clientes: qué se ve en cada vista, la búsqueda y los totales por etapa. */

export type VistaClientes = "mis" | "todos" | "sin_asignar" | "inactivos";
export type OrdenClientes = "recientes" | "alfabetico";
export type FiltroEtapa = EtapaCRM | "sin_etapa";

export const ETAPAS: { valor: Exclude<EtapaCRM, "">; nombre: string; detalle: string }[] = [
  { valor: "contacto", nombre: "Contacto", detalle: "Primer acercamiento" },
  { valor: "lead", nombre: "Lead", detalle: "Con interés comercial" },
  { valor: "oportunidad", nombre: "Oportunidad", detalle: "En negociación" },
  { valor: "cliente", nombre: "Cliente", detalle: "Ya compró" },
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

/** Busca todas las palabras, sin importar tildes ni mayúsculas. */
export function buscarClientes(clientes: CuentaComercial[], texto: string): CuentaComercial[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return clientes;
  return clientes.filter((c) => {
    const contenido = normalizar([
      c.nombre_comercial, c.razon_social, c.alias, c.numero_documento, c.codigo_cliente,
      c.nombres, c.apellido_paterno, c.apellido_materno, c.telefono, c.correo,
      ...c.contactos.flatMap((p) => [p.nombres, p.apellido_paterno, p.apellido_materno, p.telefono, p.correo]),
    ].filter(Boolean).join(" "));
    return palabras.every((palabra) => contenido.includes(palabra));
  });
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
