/** Diseño de referencia (imagen o PDF): recuadro para cargarlo y miniatura para confirmar que es el correcto. */
import { useEffect, useState } from "react";
import { FileText, ImagePlus, X } from "lucide-react";

const MAXIMO_MB = 1.5;

const peso = (bytes: number) => bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / 1024 / 1024).toLocaleString("es-BO", { maximumFractionDigits: 1 })} MB`;

function problemaDe(archivo: File) {
  if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(archivo.type)) return "Elige una imagen JPG, PNG o WEBP, o un PDF.";
  if (archivo.size > MAXIMO_MB * 1024 * 1024) return `«${archivo.name}» pesa ${peso(archivo.size)}. El máximo es 1,5 MB: elige uno más liviano.`;
  return "";
}

export function VistaArchivo({ archivo, onQuitar }: { archivo: File; onQuitar?: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const nueva = URL.createObjectURL(archivo);
    setUrl(nueva);
    return () => URL.revokeObjectURL(nueva);
  }, [archivo]);
  const esImagen = archivo.type.startsWith("image/");

  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
      <a href={url || undefined} target="_blank" rel="noreferrer" title="Ver en grande" className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white text-slate-400">
        {/* Si el navegador no puede dibujar el PDF, queda el ícono de atrás. */}
        <FileText className="h-8 w-8" />
        {url && (esImagen
          ? <img src={url} alt={`Vista previa de ${archivo.name}`} className="absolute inset-0 h-full w-full bg-white object-contain" />
          : <iframe src={`${url}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`} title={`Vista previa de ${archivo.name}`} tabIndex={-1} className="pointer-events-none absolute inset-0 h-full w-full" />)}
      </a>
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-medium text-slate-800" title={archivo.name}>{archivo.name}</p>
        <p className="text-xs text-slate-500">{esImagen ? "Imagen" : "PDF"} · {peso(archivo.size)}</p>
        <a href={url || undefined} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-blue-700 hover:underline">Ver en grande</a>
      </div>
      {onQuitar && (
        <button type="button" onClick={onQuitar} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
          <X className="h-3.5 w-3.5" /> Quitar
        </button>
      )}
    </div>
  );
}

export function CampoArchivo({ etiqueta, archivo, onCambio }: { etiqueta: string; archivo: File | null; onCambio: (archivo: File | null) => void }) {
  const [error, setError] = useState("");
  const [encima, setEncima] = useState(false);

  const recibir = (nuevo: File | undefined) => {
    if (!nuevo) return;
    const problema = problemaDe(nuevo);
    setError(problema);
    if (!problema) onCambio(nuevo);
  };

  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-slate-600">{etiqueta}</p>
      {archivo ? <VistaArchivo archivo={archivo} onQuitar={() => onCambio(null)} /> : (
        <label
          onDragOver={(event) => { event.preventDefault(); setEncima(true); }}
          onDragLeave={() => setEncima(false)}
          onDrop={(event) => { event.preventDefault(); setEncima(false); recibir(event.dataTransfer.files[0]); }}
          className={`flex cursor-pointer flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-xl border-2 border-dashed px-4 py-5 text-center transition focus-within:ring-2 focus-within:ring-blue-300 sm:flex-nowrap sm:justify-start sm:text-left ${encima ? "border-blue-500 bg-blue-100" : error ? "border-red-300 bg-red-50" : "border-blue-300 bg-blue-50 hover:border-blue-500 hover:bg-blue-100"}`}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm"><ImagePlus className="h-6 w-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-slate-800">{encima ? "Suelta el archivo aquí" : "Agregar imagen o PDF"}</span>
            <span className="block text-xs text-slate-500">Haz clic para buscarlo o arrástralo hasta aquí. JPG, PNG, WEBP o PDF, hasta 1,5 MB.</span>
          </span>
          <span aria-hidden="true" className="shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Elegir archivo</span>
          <input
            type="file"
            aria-label={etiqueta}
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="sr-only"
            onChange={(event) => {
              const nuevo = event.target.files?.[0];
              event.target.value = ""; // permite elegir de nuevo el mismo archivo
              recibir(nuevo);
            }}
          />
        </label>
      )}
      {error && !archivo && <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
