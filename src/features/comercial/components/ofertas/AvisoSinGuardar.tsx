import { useEffect } from "react";

/** Avisa antes de dejar una oferta que todavía no se guardó: por un enlace, el botón de volver o al recargar. */
export default function AvisoSinGuardar({ activo, destino, onDestino, onSalir }: {
  activo: boolean;
  /** A dónde se quiso ir; mientras tenga valor, la ventana está abierta. */
  destino: string | null;
  onDestino: (destino: string | null) => void;
  onSalir: (destino: string) => void;
}) {
  useEffect(() => {
    if (!activo) return;
    const alRecargar = (event: BeforeUnloadEvent) => event.preventDefault();
    const alSeguirEnlace = (event: MouseEvent) => {
      const enlace = (event.target as Element | null)?.closest?.("a[href]");
      const href = enlace?.getAttribute("href");
      if (!href?.startsWith("/") || enlace?.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();
      onDestino(href);
    };
    window.addEventListener("beforeunload", alRecargar);
    document.addEventListener("click", alSeguirEnlace, true);
    return () => {
      window.removeEventListener("beforeunload", alRecargar);
      document.removeEventListener("click", alSeguirEnlace, true);
    };
  }, [activo, onDestino]);

  if (!destino) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
      <section role="alertdialog" aria-modal="true" aria-labelledby="sin-guardar-titulo" className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <h2 id="sin-guardar-titulo" className="text-base font-bold text-foreground">Esta oferta no se guardó</h2>
        <p className="mt-2 text-sm text-muted-foreground">Si sales ahora, se pierde lo que cargaste. Para conservarla, vuelve y presiona «Guardar borrador»; necesita al menos un producto.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => onSalir(destino)} className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-destructive hover:bg-secondary">Salir sin guardar</button>
          <button type="button" autoFocus onClick={() => onDestino(null)} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Seguir con la oferta</button>
        </div>
      </section>
    </div>
  );
}
