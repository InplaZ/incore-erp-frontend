import { useEffect, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import { cotizacionesVersionesApi } from "../../comercial.api";

const BOTON = "w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const PRINCIPAL = "w-full rounded-lg bg-sidebar px-4 py-2.5 text-sm font-semibold text-white hover:bg-sidebar-hover disabled:opacity-50";

function descargar(archivo: Blob, nombre: string) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** La oferta tal como la recibe el cliente, para revisarla y enviarla antes de registrar el envío. */
export default function VistaOferta({ versionId, titulo, nombreArchivo, editable, bloqueo, onRegistrar, onClose }: {
  versionId: number;
  titulo: string;
  /** Sin extensión. */
  nombreArchivo: string;
  /** Un borrador todavía se puede corregir. */
  editable: boolean;
  /** Por qué no conviene enviarla todavía. */
  bloqueo?: string;
  /** Sin él, no se puede registrar el envío. */
  onRegistrar?: () => void;
  onClose: () => void;
}) {
  const [imagen, setImagen] = useState<{ archivo: Blob; url: string } | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean } | null>(null);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  // El navegador solo deja copiar imágenes en localhost o con https.
  const puedeCopiar = typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);

  useEffect(() => {
    let vigente = true;
    let url = "";
    setImagen(null);
    setAviso(null);
    cotizacionesVersionesApi.imagen(versionId).then((archivo) => {
      if (!vigente) return;
      url = URL.createObjectURL(archivo);
      setImagen({ archivo, url });
    }).catch(() => { if (vigente) setAviso({ texto: "No se pudo mostrar la oferta. Cierra e intenta otra vez.", error: true }); });
    return () => { vigente = false; if (url) URL.revokeObjectURL(url); };
  }, [versionId]);

  useEffect(() => {
    const alPresionar = (evento: KeyboardEvent) => { if (evento.key === "Escape") onClose(); };
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [onClose]);

  const copiar = async () => {
    if (!imagen) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": imagen.archivo })]);
      setAviso({ texto: "Imagen copiada. Pégala en el chat con Ctrl + V." });
    } catch {
      setAviso({ texto: "No se pudo copiar. Usa «Descargar imagen».", error: true });
    }
  };

  const descargarPdf = async () => {
    setDescargandoPdf(true);
    try {
      descargar(await cotizacionesVersionesApi.pdf(versionId), `${nombreArchivo}.pdf`);
    } catch {
      setAviso({ texto: "No se pudo descargar el PDF.", error: true });
    } finally {
      setDescargandoPdf(false);
    }
  };

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 sm:p-6">
    <section role="dialog" aria-modal="true" aria-label={titulo} className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
        <h2 className="font-bold text-slate-900">{titulo}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><X className="h-5 w-5" /></button>
      </header>
      <div className="grid min-h-0 flex-1 overflow-auto lg:grid-cols-[minmax(0,1fr)_280px] lg:overflow-hidden">
        <div className="min-h-64 bg-slate-200 p-4 lg:overflow-auto">
          {imagen ? <img src={imagen.url} alt="Oferta para el cliente" className="mx-auto w-full max-w-3xl shadow-lg" />
            : !aviso?.error && <p className="flex h-full items-center justify-center gap-2 text-sm text-slate-600"><LoaderCircle className="h-4 w-4 animate-spin" />Preparando la oferta…</p>}
        </div>
        <div className="space-y-3 p-5 lg:overflow-auto">
          {bloqueo && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">{bloqueo}</p>}
          <h3 className="text-sm font-bold text-slate-900">{onRegistrar && "1. "}Envíala al cliente</h3>
          {puedeCopiar && <>
            <button type="button" disabled={!imagen} onClick={() => void copiar()} className={PRINCIPAL}>Copiar imagen</button>
            <p className="text-xs text-slate-500">Abre el chat de WhatsApp y pega con Ctrl + V.</p>
          </>}
          <button type="button" disabled={!imagen} onClick={() => imagen && descargar(imagen.archivo, `${nombreArchivo}.png`)} className={puedeCopiar ? BOTON : PRINCIPAL}>Descargar imagen</button>
          <button type="button" disabled={descargandoPdf} onClick={() => void descargarPdf()} className={BOTON}>{descargandoPdf ? "Descargando…" : "Descargar PDF"}</button>
          {aviso && <p role="status" className={`text-xs font-medium ${aviso.error ? "text-rose-700" : "text-emerald-700"}`}>{aviso.texto}</p>}
          {onRegistrar && <div className="space-y-3 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-bold text-slate-900">2. Después de enviarla</h3>
            <button type="button" onClick={onRegistrar} className={PRINCIPAL}>Registrar envío</button>
            <p className="text-xs text-slate-500">Pasa a «Enviada» y programa el recordatorio.</p>
          </div>}
          {editable && <div className="space-y-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className={BOTON}>Seguir editando</button>
            <p className="text-xs text-slate-500">Está guardada como borrador: todavía puedes corregirla.</p>
          </div>}
        </div>
      </div>
    </section>
  </div>;
}
