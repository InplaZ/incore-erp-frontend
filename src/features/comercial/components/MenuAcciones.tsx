import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MoreVertical } from "lucide-react";

/** Botón «⋮» con acciones. Se cierra al elegir, al tocar fuera o al moverse la página. */
export default function MenuAcciones({ etiqueta, disabled, alto = 280, children }: {
  etiqueta: string;
  disabled?: boolean;
  /** Lo que ocupa con todas sus opciones, para saber si entra debajo del botón. */
  alto?: number;
  /** Recibe `elegir`, que cierra el menú antes de ejecutar la acción. */
  children: (elegir: (accion?: () => void) => () => void) => ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const [posicion, setPosicion] = useState<CSSProperties>({});
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !contenedor.current?.contains(event.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", cerrar);
    const alMoverse = () => setAbierto(false);
    window.addEventListener("scroll", alMoverse, true);
    window.addEventListener("resize", alMoverse);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", cerrar);
      window.removeEventListener("scroll", alMoverse, true);
      window.removeEventListener("resize", alMoverse);
    };
  }, [abierto]);

  // Se ubica sobre la página, para que una tabla o una ventana no lo recorten.
  const alternar = (boton: HTMLElement) => {
    const { top, bottom, right } = boton.getBoundingClientRect();
    setPosicion({
      right: window.innerWidth - right,
      ...(window.innerHeight - bottom < alto && top > alto ? { bottom: window.innerHeight - top + 4 } : { top: bottom + 4 }),
    });
    setAbierto((valor) => !valor);
  };

  return (
    <div ref={contenedor} className="shrink-0">
      <button
        type="button"
        aria-label={etiqueta}
        aria-expanded={abierto}
        onClick={(event) => alternar(event.currentTarget)}
        disabled={disabled}
        className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {abierto && (
        <div style={posicion} className="fixed z-[55] w-64 rounded-lg border border-border bg-card p-1 shadow-lg">
          {children((accion) => () => { setAbierto(false); accion?.(); })}
        </div>
      )}
    </div>
  );
}

export function Opcion({ icono, peligro, disabled, onClick, children }: { icono: ReactNode; peligro?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4 ${peligro ? "text-destructive" : "text-foreground"}`}
    >
      {icono}{children}
    </button>
  );
}
