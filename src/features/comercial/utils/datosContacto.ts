/**
 * Reglas de documento, teléfono y correo de clientes y personas.
 * El backend aplica las mismas en apps/comercial/validadores.py: si cambia una, cambia la otra.
 */
export const MAX_DIGITOS_DOCUMENTO = 12;
export const MAX_COMPLEMENTO = 5;

export interface PaisTelefono {
  codigo: string;
  nombre: string;
  /** Cantidad de números sin contar el código de país. */
  min: number;
  max: number;
}

const pais = (codigo: string, nombre: string, min: number, max = min): PaisTelefono => ({ codigo, nombre, min, max });

/** Bolivia primero por ser lo habitual; luego América y el resto. */
export const PAISES_TELEFONO: PaisTelefono[] = [
  pais("591", "Bolivia", 8),
  pais("54", "Argentina", 10, 11),
  pais("55", "Brasil", 10, 11),
  pais("56", "Chile", 9),
  pais("57", "Colombia", 10),
  pais("506", "Costa Rica", 8),
  pais("53", "Cuba", 8),
  pais("593", "Ecuador", 8, 9),
  pais("503", "El Salvador", 8),
  pais("1", "Estados Unidos / Canadá", 10),
  pais("502", "Guatemala", 8),
  pais("504", "Honduras", 8),
  pais("52", "México", 10),
  pais("505", "Nicaragua", 8),
  pais("507", "Panamá", 7, 8),
  pais("595", "Paraguay", 8, 9),
  pais("51", "Perú", 8, 9),
  pais("598", "Uruguay", 8),
  pais("58", "Venezuela", 10),
  pais("49", "Alemania", 7, 11),
  pais("86", "China", 10, 11),
  pais("34", "España", 9),
  pais("33", "Francia", 9),
  pais("91", "India", 10),
  pais("39", "Italia", 6, 11),
  pais("90", "Turquía", 10),
];

/** Para un país fuera de la lista: el código se escribe junto con el número. */
export const OTRO_PAIS: PaisTelefono = pais("otro", "Otro país", 8, 15);

export const soloDigitos = (texto: string) => texto.replace(/\D/g, "");
export const buscarPais = (codigo: string) => PAISES_TELEFONO.find((item) => item.codigo === codigo) ?? OTRO_PAIS;
export const cantidadNumeros = ({ min, max }: PaisTelefono) => (min === max ? `${min}` : `entre ${min} y ${max}`);

/** Un teléfono antiguo sin código se muestra tal cual, como si fuera de Bolivia. */
export function separarTelefono(valor: string): { pais: PaisTelefono; numero: string } {
  if (!valor.trim().startsWith("+")) return { pais: PAISES_TELEFONO[0], numero: valor };
  const digitos = soloDigitos(valor);
  const encontrado = PAISES_TELEFONO.find((item) => digitos.startsWith(item.codigo));
  return encontrado
    ? { pais: encontrado, numero: digitos.slice(encontrado.codigo.length) }
    : { pais: OTRO_PAIS, numero: digitos };
}

/** Enlace para escribirle por WhatsApp, o vacío si es un teléfono fijo de Bolivia. */
export function enlaceWhatsApp(valor: string): string {
  const { pais: origen, numero } = separarTelefono(valor);
  const digitos = soloDigitos(numero);
  if (!digitos || (origen.codigo === "591" && !/^[67]/.test(digitos))) return "";
  return `https://wa.me/${origen.codigo === OTRO_PAIS.codigo ? "" : origen.codigo}${digitos}`;
}

export function unirTelefono(elegido: PaisTelefono, numero: string): string {
  const digitos = soloDigitos(numero);
  if (!digitos) return "";
  return elegido.codigo === OTRO_PAIS.codigo ? `+${digitos}` : `+${elegido.codigo} ${digitos}`;
}

/* Cada función devuelve el mensaje de error, o vacío si el dato es válido. Todos son opcionales. */

export function errorDocumento(valor: string | null | undefined): string {
  const texto = (valor ?? "").trim();
  if (!texto) return "";
  if (/\D/.test(texto)) return "El número de documento solo debe tener números.";
  return texto.length > MAX_DIGITOS_DOCUMENTO ? `El número de documento debe tener como máximo ${MAX_DIGITOS_DOCUMENTO} números.` : "";
}

export function errorTelefono(valor: string | null | undefined): string {
  if (!valor?.trim()) return "";
  const { pais: elegido, numero } = separarTelefono(valor);
  if (/\D/.test(numero)) return "El teléfono solo debe tener números.";
  if (numero.length >= elegido.min && numero.length <= elegido.max) return "";
  return elegido.codigo === OTRO_PAIS.codigo
    ? `Con el código de país, el teléfono debe tener ${cantidadNumeros(elegido)} números.`
    : `El teléfono de ${elegido.nombre} debe tener ${cantidadNumeros(elegido)} números; tiene ${numero.length}.${
      // Los fijos se suelen dictar sin el código de área.
      elegido.codigo === "591" && numero.length === 7 ? " Si es un fijo, agrega antes el código de área: 2 en La Paz, 3 en Santa Cruz, 4 en Cochabamba." : ""}`;
}

export function errorCorreo(valor: string | null | undefined): string {
  const texto = (valor ?? "").trim();
  if (!texto) return "";
  if (!texto.includes("@")) return "Al correo le falta el arroba (@).";
  return /^[\w%+-]+(\.[\w%+-]+)*@([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(texto)
    ? ""
    : "El correo no es válido. Ejemplo: nombre@empresa.com";
}

/** Nombra solo lo que falta; el departamento y la ciudad pueden haber venido del mapa. */
export function errorUbicacion({ alias, departamento }: { alias: string; departamento: string }): string {
  const faltan = [!alias.trim() && "el alias del lugar", !departamento && "el departamento"].filter(Boolean);
  return faltan.length ? `Falta completar ${faltan.join(" y ")}.` : "";
}

/** Al editar, un dato antiguo que no se tocó no impide guardar los demás. */
export function primerError(
  datos: { numero_documento?: string | null; telefono?: string; correo?: string },
  original: { numero_documento?: string | null; telefono?: string; correo?: string } = {},
): string {
  return (
    (datos.numero_documento !== original.numero_documento && errorDocumento(datos.numero_documento)) ||
    (datos.telefono !== original.telefono && errorTelefono(datos.telefono)) ||
    (datos.correo !== original.correo && errorCorreo(datos.correo)) ||
    ""
  );
}

/** Ejemplo: «CI 1234567-1B». */
export function textoDocumento(
  cuenta: { documento_identidad?: string | null; numero_documento?: string | null; complemento_documento?: string } | null | undefined,
  conTipo = true,
): string {
  if (!cuenta?.numero_documento) return "";
  const numero = [cuenta.numero_documento, cuenta.complemento_documento].filter(Boolean).join("-");
  return conTipo ? `${cuenta.documento_identidad?.toUpperCase() ?? ""} ${numero}`.trim() : numero;
}
