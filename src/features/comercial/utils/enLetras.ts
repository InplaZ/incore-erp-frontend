const HASTA_29 = ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
const DECENAS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const CENTENAS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

/** "veintiuno mil" se dice "veintiún mil". */
const antesDeMil = (texto: string) => texto.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un");
const unir = (...partes: string[]) => partes.filter(Boolean).join(" ");

function entero(valor: number): string {
  if (valor < 30) return HASTA_29[valor];
  if (valor < 100) return DECENAS[Math.floor(valor / 10)] + (valor % 10 ? ` y ${HASTA_29[valor % 10]}` : "");
  if (valor === 100) return "cien";
  if (valor < 1000) return unir(CENTENAS[Math.floor(valor / 100)], entero(valor % 100));
  if (valor < 1_000_000) {
    const miles = Math.floor(valor / 1000);
    return unir(miles === 1 ? "mil" : `${antesDeMil(entero(miles))} mil`, entero(valor % 1000));
  }
  const millones = Math.floor(valor / 1_000_000);
  return unir(millones === 1 ? "un millón" : `${antesDeMil(entero(millones))} millones`, entero(valor % 1_000_000));
}

/** "50000" → "cincuenta mil"; "12.5" → "doce coma cinco". Vacío si no hay una cantidad mayor que cero. */
export function enLetras(cantidad: string) {
  const valor = Number(cantidad);
  if (!(valor > 0) || valor >= 1e12) return "";
  const [enteros, decimales = ""] = String(Number(valor.toFixed(2))).split(".");
  const fraccion = decimales && unir("coma", decimales.startsWith("0") ? "cero" : "", entero(Number(decimales)));
  return unir(entero(Number(enteros)) || "cero", fraccion);
}
