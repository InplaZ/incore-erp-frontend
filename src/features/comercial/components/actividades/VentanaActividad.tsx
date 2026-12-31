import type { FormEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** Marco común de las ventanas con formulario: actividades y productos de una oferta. */
export default function VentanaActividad({ titulo, descripcion, guardar, guardando, bloqueado, error, ancha, cancelar = "Cancelar", onClose, onSubmit, children }: {
  titulo: string;
  descripcion?: string;
  /** Sin texto no hay botón: la acción está en el contenido. */
  guardar?: string;
  guardando: boolean;
  bloqueado?: boolean;
  error?: string;
  /** Texto del botón que cierra, si no hay nada que cancelar. */
  cancelar?: string;
  /** Para formularios con muchos campos. */
  ancha?: boolean;
  onClose: () => void;
  onSubmit?: () => void;
  children: ReactNode;
}) {
  const enviar = (event: FormEvent) => {
    event.preventDefault();
    onSubmit?.();
  };
  // Fuera de la página: así ningún contenedor la recorta.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5">
      <section role="dialog" aria-modal="true" aria-labelledby="ventana-actividad" className={`flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl ${ancha ? "max-w-3xl" : "max-w-xl"}`}>
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="ventana-actividad" className="text-base font-bold text-foreground">{titulo}</h2>
            {descripcion && <p className="mt-0.5 break-words text-sm text-muted-foreground">{descripcion}</p>}
          </div>
          <button type="button" aria-label="Cerrar" onClick={onClose} disabled={guardando} className="rounded p-1.5 text-muted-foreground hover:bg-secondary disabled:opacity-50"><X className="h-5 w-5" /></button>
        </header>
        {error && <p role="alert" className="mx-5 mt-4 shrink-0 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
        <form onSubmit={enviar} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {children}
          </div>
          <footer className="flex shrink-0 justify-end gap-2 border-t border-border px-5 py-3">
            <button type="button" onClick={onClose} disabled={guardando} className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-50">{cancelar}</button>
            {guardar && <button type="submit" disabled={guardando || bloqueado} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">{guardando ? "Guardando…" : guardar}</button>}
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
}
