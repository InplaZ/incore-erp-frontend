import type { ReactNode } from "react";

/** Recuadro con el título en una franja, como los productos del carrito de la oferta. */
export default function Seccion({ titulo, ayuda, icono, extra, suave = false, children }: {
  titulo: string;
  ayuda?: string;
  icono?: ReactNode;
  /** A la derecha del título: un estado, por ejemplo. */
  extra?: ReactNode;
  /** Franja más clara, para una sección dentro de otra. */
  suave?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label={titulo} className="rounded-xl border border-slate-300 bg-card shadow-sm dark:border-border">
      <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-t-xl border-b border-blue-200 px-3 py-1.5 dark:border-border dark:bg-sidebar/40 ${suave ? "bg-blue-50" : "bg-blue-100"}`}>
        {icono}
        <h3 className="text-sm font-bold text-blue-800 dark:text-foreground">{titulo}</h3>
        {extra}
        {ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>}
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}
