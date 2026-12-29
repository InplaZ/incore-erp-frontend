import { useState } from "react";

/**
 * Distancias en cm desde los bordes que se indicaron. Lo que falta va centrado,
 * así que `{}` es centrado en todo sentido; `null` es que no se indicó.
 */
export type DistanciasArte = Partial<Record<Borde, string>>;
type Borde = "superior" | "inferior" | "izquierda" | "derecha";

const NOMBRES: Record<Borde, string> = { superior: "superior", inferior: "inferior", izquierda: "izquierdo", derecha: "derecho" };

function textoUbicacion(valor: DistanciasArte) {
  const medidas = (Object.keys(NOMBRES) as Borde[]).filter((borde) => valor[borde]).map((borde) => `a ${valor[borde]} cm del borde ${NOMBRES[borde]}`);
  if (!medidas.length) return "Centrado a lo alto y a lo ancho.";
  if (!valor.superior && !valor.inferior) medidas.push("centrado a lo alto");
  if (!valor.izquierda && !valor.derecha) medidas.push("centrado a lo ancho");
  const texto = medidas.join(", ");
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`;
}

type Medida = string | number | null | undefined;

/** Qué distancias no entran en el producto y por qué. Null si todo entra. */
export function errorUbicacion(valor: DistanciasArte | null | undefined, ancho: Medida, largo: Medida) {
  for (const [bordes, medida, nombre] of [[["superior", "inferior"], largo, "largo"], [["izquierda", "derecha"], ancho, "ancho"]] as [Borde[], Medida, string][]) {
    const usados = bordes.filter((borde) => Number(valor?.[borde]) > 0);
    const suma = usados.reduce((total, borde) => total + Number(valor?.[borde]), 0);
    if (!(Number(medida) > 0) || suma < Number(medida)) continue;
    const cm = `${Number(suma.toFixed(2))} cm`;
    return {
      bordes: usados,
      mensaje: usados.length > 1
        ? `Las distancias ${bordes.join(" y ")} suman ${cm} y el ${nombre} es de ${Number(medida)} cm: no queda espacio para el arte.`
        : `La distancia ${usados[0]} es de ${cm} y el ${nombre} es de ${Number(medida)} cm: no queda espacio para el arte.`,
    };
  }
  return null;
}

/** Dónde va el arte en una impresión dimensionada: centrado o a cierta distancia de los bordes. */
export default function UbicacionArte({ etiqueta, valor, ancho, largo, onCambio, claseEtiqueta }: {
  etiqueta: string;
  valor: DistanciasArte | null | undefined;
  /** Medidas de la bolsa cerrada, para el dibujo y para avisar si no entra. */
  ancho?: Medida;
  largo?: Medida;
  onCambio: (valor: DistanciasArte) => void;
  claseEtiqueta: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const conMedidas = Boolean(valor && Object.keys(valor).length) || (abierto && valor !== null);
  const distancias = valor ?? {};

  const escribir = (borde: Borde, texto: string) => {
    const numero = texto.replace(",", ".");
    if (!/^\d{0,4}(\.\d{0,2})?$/.test(numero)) return;
    setAbierto(true);
    const { [borde]: _anterior, ...resto } = distancias;
    onCambio(numero ? { ...resto, [borde]: numero } : resto);
  };
  const error = errorUbicacion(valor, ancho, largo);
  // El dibujo guarda la proporción de la bolsa y acerca el arte a los bordes indicados.
  const proporcion = Math.min(1.6, Math.max(0.6, Number(largo) / Number(ancho) || 1.3));
  const lado = (inicio?: string, fin?: string) => (inicio && fin ? "stretch" : inicio ? "start" : fin ? "end" : "center");

  return <div role="group" aria-label={etiqueta} className="flex flex-wrap items-start gap-x-6 gap-y-3">
    <div>
      <span className={claseEtiqueta}>{etiqueta}</span>
      <div className="inline-flex rounded-lg border border-slate-400 bg-white p-0.5">
        {([["Centrado", valor !== null && valor !== undefined && !conMedidas], ["Con medidas", conMedidas]] as const).map(([nombre, activo]) => (
          <button
            key={nombre} type="button" aria-pressed={activo}
            onClick={() => { setAbierto(nombre === "Con medidas"); if (nombre === "Centrado" || !valor) onCambio({}); }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${activo ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
          >{nombre}</button>
        ))}
      </div>
    </div>
    <div className={`min-w-60 flex-1 ${conMedidas ? "" : "self-end pb-2.5"}`}>
      {conMedidas && <div className="mb-1.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(NOMBRES) as Borde[]).map((borde) => (
          <label key={borde} className="block">
            <span className={`${claseEtiqueta} capitalize`}>{borde}</span>
            <input
              inputMode="decimal" autoComplete="off" value={distancias[borde] ?? ""} placeholder="cm" aria-invalid={error?.bordes.includes(borde) || undefined}
              aria-label={`${etiqueta}: distancia ${borde} en cm`} onChange={(event) => escribir(borde, event.target.value)}
              className="h-[38px] w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 aria-invalid:border-red-500 aria-invalid:ring-red-100"
            />
          </label>
        ))}
      </div>}
      <p className="text-xs text-slate-500">
        <span aria-live="polite" className="font-medium text-slate-700">{valor ? textoUbicacion(valor) : "Sin indicar."}</span>
        {conMedidas && " Lo que dejes vacío va centrado."}
      </p>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{error.mensaje}</p>}
    </div>
    {conMedidas && (
      <div aria-hidden="true" className="mx-auto grid w-16 shrink-0 rounded-sm border-2 border-slate-400 bg-white p-1" style={{ height: 64 * proporcion }}>
        <div
          className="grid min-h-6 min-w-9 place-items-center rounded-sm border border-dashed border-blue-500 bg-blue-50 text-[11px] font-semibold text-blue-700"
          style={{ justifySelf: lado(distancias.izquierda, distancias.derecha), alignSelf: lado(distancias.superior, distancias.inferior) }}
        >Arte</div>
      </div>
    )}
  </div>;
}
