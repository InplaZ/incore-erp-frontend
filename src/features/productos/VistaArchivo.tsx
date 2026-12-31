/** Diseños de referencia (imágenes o PDF): recuadro para cargarlos y miniaturas para confirmar que son los correctos. */
import { useEffect, useState } from "react";
import { FileText, ImagePlus, X } from "lucide-react";

import VisorArchivo from "@/components/ui/VisorArchivo";

const MAXIMO_MB = 1.5;
/** Mismo límite que aplica el servidor. */
export const MAXIMO_DISENOS = 6;

const peso = (bytes: number) => bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / 1024 / 1024).toLocaleString("es-BO", { maximumFractionDigits: 1 })} MB`;

function problemaDe(archivo: File) {
  if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(archivo.type)) return `«${archivo.name}» no se admite: elige una imagen JPG, PNG o WEBP, o un PDF.`;
  if (archivo.size > MAXIMO_MB * 1024 * 1024) return `«${archivo.name}» pesa ${peso(archivo.size)}. El máximo es 1,5 MB: elige uno más liviano.`;
  return "";
}

const mismo = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

function Miniatura({ archivo, grande, onQuitar }: { archivo: File; grande?: boolean; onQuitar?: () => void }) {
  const [url, setUrl] = useState("");
  const [ampliado, setAmpliado] = useState(false);
  const esImagen = archivo.type.startsWith("image/");
  useEffect(() => {
    const nueva = URL.createObjectURL(archivo);
    setUrl(nueva);
    return () => URL.revokeObjectURL(nueva);
  }, [archivo]);

  return (
    <li className={`relative min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-1.5 ${grande ? "w-36" : ""}`}>
      <button type="button" onClick={() => setAmpliado(true)} aria-label={`Ver ${archivo.name} en grande`} title="Ver en grande" className={`relative flex w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white text-slate-400 ${grande ? "h-28" : "h-16"}`}>
        {/* Si el navegador no puede dibujar el PDF, queda el ícono de atrás. */}
        <FileText className="h-7 w-7" />
        {url && (esImagen
          ? <img src={url} alt={`Vista previa de ${archivo.name}`} className="absolute inset-0 h-full w-full bg-white object-contain" />
          : <iframe src={`${url}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`} title={`Vista previa de ${archivo.name}`} tabIndex={-1} className="pointer-events-none absolute inset-0 h-full w-full" />)}
      </button>
      {ampliado && url && <VisorArchivo url={url} nombre={archivo.name} pdf={!esImagen} onClose={() => setAmpliado(false)} />}
      <p className="mt-1 truncate text-[11px] font-medium leading-4 text-slate-700" title={archivo.name}>{archivo.name}</p>
      {onQuitar && (
        <button type="button" onClick={onQuitar} aria-label={`Quitar ${archivo.name}`} title="Quitar" className="absolute right-0.5 top-0.5 rounded-full border border-slate-200 bg-white p-1 text-slate-600 shadow-sm hover:bg-red-50 hover:text-red-700">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </li>
  );
}

/** Imagen o diseño ya guardado. La imagen se amplía aquí mismo; el PDF se abre aparte, porque el servidor no permite incrustarlo. */
export function EnlaceDiseno({ archivo, medida, nombre }: { archivo: string; medida: string; nombre?: string }) {
  const [ampliado, setAmpliado] = useState(false);
  const titulo = nombre ?? "Diseño de referencia";
  const clase = `flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white text-blue-700 ${medida}`;
  if (/\.pdf($|\?)/i.test(archivo)) {
    return <a href={archivo} target="_blank" rel="noreferrer" title="Ver el diseño" className={clase}><FileText className="h-1/2 w-1/2" /></a>;
  }
  return <>
    <button type="button" onClick={() => setAmpliado(true)} aria-label={`Ampliar ${nombre ?? "diseño"}`} title="Ver en grande" className={`cursor-zoom-in ${clase}`}><img src={archivo} alt={titulo} className="h-full w-full object-contain" /></button>
    {ampliado && <VisorArchivo url={archivo} nombre={titulo} onClose={() => setAmpliado(false)} />}
  </>;
}

const REJILLA = "grid grid-cols-3 gap-2 sm:grid-cols-4";

export function VistaArchivos({ archivos, grandes }: { archivos: File[]; grandes?: boolean }) {
  return <ul aria-label="Diseños de referencia" className={grandes ? "flex flex-wrap gap-2" : REJILLA}>{archivos.map((archivo) => <Miniatura key={`${archivo.name}-${archivo.lastModified}-${archivo.size}`} archivo={archivo} grande={grandes} />)}</ul>;
}

export function CampoArchivos({ etiqueta, archivos, onCambio }: { etiqueta: string; archivos: File[]; onCambio: (archivos: File[]) => void }) {
  const [errores, setErrores] = useState<string[]>([]);
  const [encima, setEncima] = useState(false);
  const vacio = archivos.length === 0;

  /** Los válidos se agregan aunque otro falle; el aviso dice cuál no entró y por qué. */
  const recibir = (lista: FileList | null) => {
    const nuevos = Array.from(lista ?? []);
    if (nuevos.length === 0) return;
    const problemas = nuevos.map(problemaDe).filter(Boolean);
    const validos = nuevos.filter((archivo) => !problemaDe(archivo) && !archivos.some((otro) => mismo(otro, archivo)));
    const caben = validos.slice(0, MAXIMO_DISENOS - archivos.length);
    if (caben.length < validos.length) problemas.push(`Se admiten hasta ${MAXIMO_DISENOS} archivos por producto.`);
    setErrores(problemas);
    if (caben.length > 0) onCambio([...archivos, ...caben]);
  };

  const selector = (
    <label
      onDragOver={(event) => { event.preventDefault(); setEncima(true); }}
      onDragLeave={() => setEncima(false)}
      onDrop={(event) => { event.preventDefault(); setEncima(false); recibir(event.dataTransfer.files); }}
      className={`flex cursor-pointer items-center justify-center rounded-xl border-2 border-dashed text-center transition focus-within:ring-2 focus-within:ring-blue-300 ${vacio ? "min-h-[6.5rem] gap-3 px-3 py-3" : "h-full min-h-[5.75rem] flex-col gap-1 p-1.5"} ${encima ? "border-blue-500 bg-blue-100" : "border-blue-300 bg-blue-50 hover:border-blue-500 hover:bg-blue-100"}`}
    >
      <ImagePlus className={`shrink-0 text-blue-700 ${vacio ? "h-7 w-7" : "h-5 w-5"}`} aria-hidden="true" />
      <span className={vacio ? "min-w-0 text-left" : ""}>
        <span className={`block font-semibold text-blue-800 ${vacio ? "text-sm" : "text-[11px]"}`}>{encima ? "Suelta aquí" : vacio ? "Agregar imágenes o PDF" : "Agregar otro"}</span>
        {vacio && <span className="block text-xs text-slate-500">Elige o arrastra uno o varios. Hasta {MAXIMO_DISENOS}, de 1,5 MB cada uno.</span>}
      </span>
      <input
        type="file"
        multiple
        aria-label={etiqueta}
        accept="image/png,image/jpeg,image/webp,application/pdf"
        className="sr-only"
        onChange={(event) => {
          recibir(event.target.files);
          event.target.value = ""; // permite elegir de nuevo el mismo archivo
        }}
      />
    </label>
  );

  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-slate-600">{etiqueta}{!vacio && ` (${archivos.length} de ${MAXIMO_DISENOS})`}</p>
      {vacio ? selector : (
        <ul className={REJILLA}>
          {archivos.map((archivo) => (
            <Miniatura key={`${archivo.name}-${archivo.lastModified}-${archivo.size}`} archivo={archivo} onQuitar={() => { setErrores([]); onCambio(archivos.filter((otro) => otro !== archivo)); }} />
          ))}
          {archivos.length < MAXIMO_DISENOS && <li>{selector}</li>}
        </ul>
      )}
      {errores.length > 0 && <div role="alert" className="mt-1.5 space-y-0.5 text-xs font-medium text-red-600">{errores.map((texto) => <p key={texto}>{texto}</p>)}</div>}
    </div>
  );
}
