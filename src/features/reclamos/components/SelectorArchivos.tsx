import { useCallback, useState } from "react";
import { FileText, ImagePlus, X } from "lucide-react";

import { ACEPTA, esImagen, problemaDeArchivo } from "../reclamos.model";
import { ETIQUETA } from "./estilos";

/** Muestra una imagen que está en memoria y libera su dirección al quitarla. */
export function ImagenLocal({ archivo, alt, className }: { archivo: Blob; alt: string; className?: string }) {
  const mostrar = useCallback((imagen: HTMLImageElement | null) => {
    if (!imagen) return;
    const url = URL.createObjectURL(archivo);
    imagen.src = url;
    return () => URL.revokeObjectURL(url);
  }, [archivo]);
  return <img ref={mostrar} alt={alt} className={className} />;
}

/** Fotos o PDF por adjuntar. */
export default function SelectorArchivos({ etiqueta, archivos, maximo, onCambio, error, disabled }: {
  etiqueta: string;
  archivos: File[];
  maximo: number;
  onCambio: (archivos: File[]) => void;
  error?: string;
  disabled?: boolean;
}) {
  const [problema, setProblema] = useState("");
  const [encima, setEncima] = useState(false);

  const recibir = (nuevos: File[]) => {
    const problemas = nuevos.map(problemaDeArchivo).filter(Boolean);
    const validos = nuevos.filter((archivo) => !problemaDeArchivo(archivo));
    const entran = validos.slice(0, maximo - archivos.length);
    if (entran.length < validos.length) problemas.push(`Se pueden adjuntar hasta ${maximo}. Después de registrar se pueden agregar más.`);
    setProblema(problemas[0] ?? "");
    if (entran.length) onCambio([...archivos, ...entran]);
  };
  const aviso = problema || error;

  return (
    <div>
      <p className={ETIQUETA}>{etiqueta}</p>
      {archivos.length > 0 && (
        <ul className="mb-2 space-y-2">
          {archivos.map((archivo, indice) => (
            <li key={`${archivo.name}-${indice}`} className="flex items-center gap-3 rounded-lg border border-border p-2">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary text-muted-foreground">
                {esImagen(archivo.name) ? <ImagenLocal archivo={archivo} alt="" className="h-full w-full object-cover" /> : <FileText className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={archivo.name}>{archivo.name}</span>
              <button type="button" disabled={disabled} aria-label={`Quitar ${archivo.name}`} onClick={() => { setProblema(""); onCambio(archivos.filter((_, posicion) => posicion !== indice)); }} className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {archivos.length < maximo && (
        <label
          onDragOver={(event) => { event.preventDefault(); setEncima(true); }}
          onDragLeave={() => setEncima(false)}
          onDrop={(event) => { event.preventDefault(); setEncima(false); recibir([...event.dataTransfer.files]); }}
          className={`flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed px-4 py-3 text-sm focus-within:ring-2 focus-within:ring-primary/30 ${encima ? "border-primary bg-primary/10" : "border-border hover:bg-secondary"}`}
        >
          <ImagePlus className="h-5 w-5 shrink-0 text-primary" />
          <span>
            <span className="block font-medium text-foreground">{archivos.length ? "Agregar otro archivo" : "Elegir fotos o PDF"}</span>
            <span className="block text-xs text-muted-foreground">También puedes arrastrarlos aquí. Hasta 10 MB cada uno.</span>
          </span>
          <input
            type="file" multiple={maximo > 1} accept={ACEPTA} aria-label={etiqueta} disabled={disabled} className="sr-only"
            onChange={(event) => {
              const nuevos = [...(event.target.files ?? [])];
              event.target.value = ""; // permite elegir de nuevo el mismo archivo
              recibir(nuevos);
            }}
          />
        </label>
      )}
      {aviso && <p role="alert" className="mt-1 text-xs font-medium text-destructive">{aviso}</p>}
    </div>
  );
}
