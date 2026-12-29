import type { ReactNode } from "react";

const DIRECCIONES = [
  { nombre: "hacia la izquierda", giro: -90 },
  { nombre: "hacia la derecha", giro: 90 },
  { nombre: "hacia arriba", giro: 0 },
  { nombre: "hacia abajo", giro: 180 },
];

const FIGURAS = [1, 2, 3, 4, 5, 6, 7, 8].map((numero) => {
  const { nombre, giro } = DIRECCIONES[(numero - 1) % 4];
  const detras = numero <= 4;
  return { numero, giro, detras, nombre: `Figura ${numero}: sale por ${detras ? "detrás" : "delante"}, impresión ${nombre}` };
});

/** Rollo con la lámina por detrás o por delante; la cara muestra hacia dónde apunta la impresión. */
function Rollo({ giro, detras }: { giro: number; detras: boolean }) {
  const lamina = <rect x="14" y={detras ? 14 : 6} width="44" height={detras ? 58 : 66} className="fill-muted stroke-muted-foreground" />;
  return (
    <svg viewBox="0 0 80 76" aria-hidden="true" className="h-16 w-full">
      {detras && lamina}
      <rect x="6" y="4" width="68" height="20" rx="8" className="fill-background stroke-muted-foreground" />
      <ellipse cx="66" cy="14" rx="7" ry="10" className="fill-background stroke-muted-foreground" />
      <ellipse cx="66" cy="14" rx="3" ry="4.5" className="fill-none stroke-muted-foreground" />
      {!detras && lamina}
      <g transform={`translate(36 49) rotate(${giro})`} className="fill-foreground stroke-foreground">
        <circle cx="-9" cy="-9" r="4" />
        <circle cx="9" cy="-9" r="4" />
        <circle r="12" className="fill-background" />
        <circle cx="-4.5" cy="-2.5" r="1" />
        <circle cx="4.5" cy="-2.5" r="1" />
        <ellipse cy="4" rx="2.6" ry="1.6" />
      </g>
    </svg>
  );
}

export default function FiguraFinalSelector({ value, onChange, children }: {
  value: number | null;
  onChange: (figura: number | null) => void;
  children?: ReactNode;
}) {
  return (
    <fieldset className="rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-semibold">Cortado · Rebobinado · Figura final</legend>
      {children}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>{FIGURAS.find((figura) => figura.numero === value)?.nombre ?? "Elige cómo debe quedar el rollo. Es una sola por OT."}</p>
        {value !== null && (
          <button type="button" onClick={() => onChange(null)} className="font-medium text-primary hover:underline">Quitar</button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {FIGURAS.map((figura) => (
          <label
            key={figura.numero}
            title={figura.nombre}
            className={`relative cursor-pointer rounded-md border p-2 text-center text-xs focus-within:ring-2 focus-within:ring-primary ${value === figura.numero ? "border-primary bg-primary/10 font-semibold" : "border-border hover:bg-muted/50"}`}
          >
            <input
              type="radio"
              name="figura-final"
              aria-label={figura.nombre}
              checked={value === figura.numero}
              onChange={() => onChange(figura.numero)}
              className="sr-only"
            />
            <Rollo giro={figura.giro} detras={figura.detras} />
            {figura.numero}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
